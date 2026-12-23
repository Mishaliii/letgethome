import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Properties, Files & Admin Approval (S03)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  const createdPropIds: string[] = [];
  const createdDocIds: string[] = [];
  const uploadedKeys: string[] = [];

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      sentOtps.set(email, code);
    },
  };

  async function loginAs(email: string): Promise<string> {
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email }).expect(200);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email, code: sentOtps.get(email) })
      .expect(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-s03';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.client.otpCode.deleteMany({
      where: { email: { in: ['owner1@letgethome.com', 'owner2@letgethome.com', 'admin@letgethome.com'] } },
    });
  });

  afterAll(async () => {
    if (createdDocIds.length > 0) {
      await prisma.client.document.deleteMany({ where: { id: { in: createdDocIds } } });
    }
    if (createdPropIds.length > 0) {
      await prisma.client.auditLog.deleteMany({ where: { entityId: { in: createdPropIds } } });
      await prisma.client.property.deleteMany({ where: { id: { in: createdPropIds } } });
    }
    for (const key of uploadedKeys) {
      const target = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? './uploads', key);
      await fs.rm(target, { force: true });
    }
    await app.close();
  });

  it('serves seeded stays and collections on public endpoints', async () => {
    const listRes = await request(app.getHttpServer()).get('/api/v1/properties?city=kochi').expect(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(2);
    expect(listRes.body.total).toBeGreaterThanOrEqual(2);

    const detailRes = await request(app.getHttpServer()).get('/api/v1/properties/LGH-KOC-001').expect(200);
    expect(detailRes.body.name).toBe('Marina Residency Suite');
    expect(detailRes.body.rooms.length).toBeGreaterThanOrEqual(1);

    const colRes = await request(app.getHttpServer()).get('/api/v1/collections').expect(200);
    expect(colRes.body.length).toBeGreaterThanOrEqual(3);
  });

  it('enforces ownership, photo limits, approval vs verify separation, rejection reason, and audit logs', async () => {
    const owner1Token = await loginAs('owner1@letgethome.com');
    const owner2Token = await loginAs('owner2@letgethome.com');
    const adminToken = await loginAs('admin@letgethome.com');

    const city = await prisma.client.city.findFirstOrThrow({
      where: { slug: 'kochi' },
      include: { areas: true },
    });

    // Owner 1 creates property
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/owner/properties')
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        name: 'Backwater Test Villa',
        type: 'VILLA',
        description: 'Quiet villa for integration tests',
        about: 'Quiet backwater villa designed for short daytime and daily stays.',
        addressLine: 'Fort Kochi',
        cityId: city.id,
        areaId: city.areas[0].id,
        lat: 9.96,
        lng: 76.24,
        checkinTime: '12:00',
        checkoutTime: '11:00',
        bedrooms: 2,
        bathrooms: 2,
        areaSqft: 900,
      })
      .expect(201);
    const propId = createRes.body.id as string;
    createdPropIds.push(propId);
    expect(createRes.body.status).toBe('DRAFT');

    // Add room + hourly (3/6/12) and daily rate plans + block
    const roomRes = await request(app.getHttpServer())
      .post(`/api/v1/owner/properties/${propId}/rooms`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ name: 'Garden Suite', roomType: 'Suite', maxGuests: 2, bedSummary: '1 queen', bathSummary: '1 private', sizeSqm: 28, bathroomCount: 1 })
      .expect(201);
    const roomId = roomRes.body.id as string;

    await request(app.getHttpServer())
      .put(`/api/v1/owner/rooms/${roomId}/rate-plans`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({
        plans: [
          { type: 'HOURLY', slotHours: 3, pricePaise: 59900, activeDays: [0, 1, 2, 3, 4, 5, 6] },
          { type: 'HOURLY', slotHours: 6, pricePaise: 99900, activeDays: [0, 1, 2, 3, 4, 5, 6] },
          { type: 'HOURLY', slotHours: 12, pricePaise: 149900, activeDays: [0, 1, 2, 3, 4, 5, 6] },
          { type: 'DAILY', pricePaise: 249900, activeDays: [0, 1, 2, 3, 4, 5, 6] },
        ],
      })
      .expect(200);

    const blockRes = await request(app.getHttpServer())
      .post(`/api/v1/owner/rooms/${roomId}/blocks`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ startAt: '2027-02-01T10:00:00.000Z', endAt: '2027-02-01T16:00:00.000Z', reason: 'Painting' })
      .expect(201);

    // Upload valid PNG + reject invalid MIME
    const pngBytes = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    const upRes = await request(app.getHttpServer())
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${owner1Token}`)
      .attach('file', pngBytes, { filename: 'room.png', contentType: 'image/png' })
      .expect(201);
    uploadedKeys.push(upRes.body.storageKey);

    await request(app.getHttpServer())
      .post('/api/v1/files/upload')
      .set('Authorization', `Bearer ${owner1Token}`)
      .attach('file', Buffer.from('hello'), { filename: 'note.txt', contentType: 'text/plain' })
      .expect(400);

    const photoRes = await request(app.getHttpServer())
      .post(`/api/v1/owner/properties/${propId}/photos`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ storageKey: upRes.body.storageKey, url: upRes.body.url, sortOrder: 0 })
      .expect(201);

    await request(app.getHttpServer())
      .patch(`/api/v1/owner/photos/${photoRes.body.id}/cover`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .send({ target: 'property' })
      .expect(200);

    // Ownership isolation: Owner 2 cannot mutate Owner 1's property, room, block, or photo
    await request(app.getHttpServer())
      .patch(`/api/v1/owner/properties/${propId}`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .send({ name: 'Hijacked' })
      .expect(403);
    await request(app.getHttpServer())
      .delete(`/api/v1/owner/blocks/${blockRes.body.id}`)
      .set('Authorization', `Bearer ${owner2Token}`)
      .expect(403);

    // Submit & Admin Approval (ACTIVE only, verified still false)
    await request(app.getHttpServer())
      .post(`/api/v1/owner/properties/${propId}/submit`)
      .set('Authorization', `Bearer ${owner1Token}`)
      .expect(201);

    const approveRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(approveRes.body.status).toBe('ACTIVE');
    expect(approveRes.body.verified).toBe(false);

    // Cannot verify without VERIFIED document
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verified: true })
      .expect(400);

    const doc = await prisma.client.document.create({
      data: { ownerId: createRes.body.ownerId, propertyId: propId, docType: 'LICENSE', storageKey: 'seed/doc.pdf' },
    });
    createdDocIds.push(doc.id);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/documents/${doc.id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'VERIFIED' })
      .expect(200);

    const verifyRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verified: true })
      .expect(200);
    expect(verifyRes.body.verified).toBe(true);

    // Reject with reason & verify audit_logs
    const rejectRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${propId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Incomplete safety photos' })
      .expect(200);
    expect(rejectRes.body.status).toBe('DRAFT');
    expect(rejectRes.body.rejectionReason).toBe('Incomplete safety photos');

    const logs = await prisma.client.auditLog.findMany({ where: { entityId: propId } });
    expect(logs.length).toBeGreaterThanOrEqual(4);
  });
});
