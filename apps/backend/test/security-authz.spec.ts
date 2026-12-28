import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { UserRole } from '@letgethome/types';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { signUserAccessToken } from '../src/modules/auth/auth-token.util.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

@Controller('__test-errors')
class ThrowTestController {
  @Get('boom')
  boom() {
    throw new Error('SECRET_DB_CONNECTION_STRING_LEAK');
  }
}

describe('Security Authorization, IDOR, Uploads & Error Scrubbing', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const runId = Date.now();
  const createdUserIds: string[] = [];
  const createdOwnerIds: string[] = [];
  const createdPropIds: string[] = [];
  const createdBookingIds: string[] = [];
  const createdDocIds: string[] = [];
  const createdCallbackIds: string[] = [];
  const uploadedFiles: string[] = [];
  const origNodeEnv = process.env.NODE_ENV;

  let guestAToken = '';
  let guestBToken = '';
  let ownerPendingToken = '';
  let ownerAToken = '';
  let ownerBToken = '';
  let adminToken = '';
  let ownerAProfileId = '';
  let ownerAPropId = '';
  let bookingId = '';
  let docStorageKey = '';

  const mockMailer: MailerProvider = {
    async sendOtp() {},
    async sendGiftCard() {},
    async sendEmail() {},
  };

  async function seedUser(tag: string, role: UserRole, ownerStatus?: 'PENDING' | 'APPROVED') {
    const email = `sec-${tag}-${runId}@letgethome.com`;
    const user = await prisma.client.user.create({
      data: { email, name: `Sec ${tag}`, role, referralCode: `SEC${tag.toUpperCase()}${String(runId).slice(-6)}`, emailVerifiedAt: new Date() },
    });
    createdUserIds.push(user.id);
    let ownerId = '';
    if (role === UserRole.OWNER) {
      const owner = await prisma.client.ownerProfile.create({
        data: {
          userId: user.id,
          businessName: `Biz ${tag}`,
          status: ownerStatus ?? 'APPROVED',
          approvedAt: ownerStatus === 'APPROVED' ? new Date() : null,
        },
      });
      createdOwnerIds.push(owner.id);
      ownerId = owner.id;
    } else if (role === UserRole.GUEST) {
      await prisma.client.wallet.create({ data: { userId: user.id, balancePaise: 0 } });
    }
    const accessToken = signUserAccessToken({ id: user.id, email: user.email, role: user.role as UserRole });
    return { user, ownerId, token: accessToken };
  }

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-security';
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ThrowTestController],
    })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const gA = await seedUser('ga', UserRole.GUEST);
    const gB = await seedUser('gb', UserRole.GUEST);
    const oPending = await seedUser('op', UserRole.OWNER, 'PENDING');
    const oA = await seedUser('oa', UserRole.OWNER, 'APPROVED');
    const oB = await seedUser('ob', UserRole.OWNER, 'APPROVED');
    const adm = await seedUser('adm', UserRole.ADMIN);
    guestAToken = gA.token;
    guestBToken = gB.token;
    ownerPendingToken = oPending.token;
    ownerAToken = oA.token;
    ownerBToken = oB.token;
    adminToken = adm.token;
    ownerAProfileId = oA.ownerId;

    const area = await prisma.client.area.findFirstOrThrow();
    const prop = await prisma.client.property.create({
      data: {
        ownerId: ownerAProfileId, cityId: area.cityId, areaId: area.id,
        referenceCode: `LGH-SEC-${runId}`, name: 'Sec Test Stay', type: 'HOMESTAY',
        description: 'Security test homestay in Kochi.', addressLine: 'Marine Drive, Kochi',
        lat: 9.97, lng: 76.28, status: 'ACTIVE',
      },
    });
    createdPropIds.push(prop.id);
    ownerAPropId = prop.id;

    const room = await prisma.client.room.create({
      data: { propertyId: prop.id, name: 'Sec Room', roomType: 'DELUXE', maxGuests: 2, bedSummary: '1 Queen Bed', bathSummary: '1 Attached Bath' },
    });
    const plan = await prisma.client.ratePlan.create({
      data: { roomId: room.id, type: 'HOURLY', slotHours: 3, pricePaise: 100000, activeDays: [0, 1, 2, 3, 4, 5, 6], isActive: true },
    });
    const booking = await prisma.client.booking.create({
      data: {
        referenceCode: `LGH-SBK-${runId}`, guestId: gA.user.id, roomId: room.id, ratePlanId: plan.id,
        bookingType: 'HOURLY', startAt: new Date('2027-09-10T10:00:00.000Z'),
        endAt: new Date('2027-09-10T13:00:00.000Z'), bufferEndAt: new Date('2027-09-10T13:30:00.000Z'),
        baseAmountPaise: 100000, gstPaise: 12000, totalAmountPaise: 112000, commissionPaise: 15000, status: 'CONFIRMED',
      },
    });
    bookingId = booking.id;
    createdBookingIds.push(booking.id);
  });

  afterEach(() => {
    process.env.NODE_ENV = origNodeEnv;
  });

  afterAll(async () => {
    try {
      for (const rel of uploadedFiles) {
        await fs.unlink(path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? './uploads', rel)).catch(() => {});
      }
      if (createdDocIds.length > 0) await prisma.client.document.deleteMany({ where: { id: { in: createdDocIds } } });
      if (createdBookingIds.length > 0) await prisma.client.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
      if (createdPropIds.length > 0) await prisma.client.property.deleteMany({ where: { id: { in: createdPropIds } } });
      if (createdOwnerIds.length > 0) await prisma.client.ownerProfile.deleteMany({ where: { id: { in: createdOwnerIds } } });
      if (createdCallbackIds.length > 0) {
        await prisma.client.job.deleteMany({
          where: { OR: createdCallbackIds.map((id) => ({ payload: { path: ['data', 'callbackId'], equals: id } })) },
        });
        await prisma.client.callback.deleteMany({ where: { id: { in: createdCallbackIds } } });
      }
      if (createdUserIds.length > 0) {
        await prisma.client.propertyNote.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.client.wallet.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.client.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
        await prisma.client.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    } finally {
      await app.close();
    }
  });

  it('enforces auth & role matrix across protected guest, owner, and admin routes', async () => {
    await request(app.getHttpServer()).get('/api/v1/bookings/me').expect(401);
    await request(app.getHttpServer()).get('/api/v1/wallet').expect(401);
    await request(app.getHttpServer()).get('/api/v1/owner/properties').expect(401);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').expect(401);

    await request(app.getHttpServer()).get('/api/v1/owner/properties').set('Authorization', `Bearer ${guestAToken}`).expect(403);
    await request(app.getHttpServer()).get('/api/v1/owner/properties').set('Authorization', `Bearer ${ownerPendingToken}`).expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${guestAToken}`).expect(403);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${ownerAToken}`).expect(403);
    await request(app.getHttpServer()).get('/api/v1/bookings/me').set('Authorization', `Bearer ${ownerAToken}`).expect(403);

    await request(app.getHttpServer()).get('/api/v1/owner/properties').set('Authorization', `Bearer ${ownerAToken}`).expect(200);
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').set('Authorization', `Bearer ${adminToken}`).expect(200);
  });

  it('prevents cross-user and cross-owner IDOR on bookings, notes, properties, and rooms', async () => {
    await request(app.getHttpServer()).get(`/api/v1/bookings/${bookingId}`).set('Authorization', `Bearer ${guestBToken}`).expect(403);
    await request(app.getHttpServer()).get(`/api/v1/bookings/${bookingId}/cancel-preview`).set('Authorization', `Bearer ${guestBToken}`).expect(403);
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bookingId}/guest-id`)
      .set('Authorization', `Bearer ${guestBToken}`)
      .send({ guestIdType: 'Passport', guestIdNumber: 'P999999' })
      .expect(403);

    await request(app.getHttpServer())
      .put(`/api/v1/properties/${ownerAPropId}/note`)
      .set('Authorization', `Bearer ${guestAToken}`)
      .send({ note: 'Private note A' })
      .expect(200);
    const noteB = await request(app.getHttpServer())
      .get(`/api/v1/properties/${ownerAPropId}/note`)
      .set('Authorization', `Bearer ${guestBToken}`)
      .expect(200);
    expect(noteB.body.note ?? '').toBe('');

    await request(app.getHttpServer())
      .patch(`/api/v1/owner/properties/${ownerAPropId}`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ name: 'Hijacked Name' })
      .expect(403);
    await request(app.getHttpServer())
      .post(`/api/v1/owner/properties/${ownerAPropId}/rooms`)
      .set('Authorization', `Bearer ${ownerBToken}`)
      .send({ name: 'Hijacked Room', roomType: 'DELUXE', maxGuests: 2, bedSummary: '1 Queen Bed', bathSummary: '1 Bath' })
      .expect(403);
  });

  it('checks magic bytes on upload, rejects traversal, and keeps KYC docs private to owner & admin', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/files/upload?folder=stays')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .attach('file', Buffer.from('<script>alert(1)</script>'), { filename: 'evil.png', contentType: 'image/png' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/files/upload?folder=stays')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .attach('file', Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n'), { filename: 'doc.pdf', contentType: 'application/pdf' })
      .expect(400);

    const up = await request(app.getHttpServer())
      .post('/api/v1/files/upload?folder=docs')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .attach('file', PNG_1X1, { filename: 'kyc.png', contentType: 'image/png' })
      .expect(201);
    docStorageKey = up.body.storageKey as string;
    uploadedFiles.push(docStorageKey);

    await request(app.getHttpServer())
      .post('/api/v1/owner/documents')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ docType: 'BUSINESS_ID', storageKey: '../etc/passwd' })
      .expect(400);

    const docRes = await request(app.getHttpServer())
      .post('/api/v1/owner/documents')
      .set('Authorization', `Bearer ${ownerAToken}`)
      .send({ docType: 'BUSINESS_ID', storageKey: docStorageKey })
      .expect(201);
    createdDocIds.push(docRes.body.id as string);

    const docUrl = `/api/v1/files/local/${docStorageKey}`;
    await request(app.getHttpServer()).get(docUrl).expect(401);
    await request(app.getHttpServer()).get(docUrl).set('Authorization', `Bearer ${guestAToken}`).expect(403);
    await request(app.getHttpServer()).get(docUrl).set('Authorization', `Bearer ${ownerBToken}`).expect(403);
    await request(app.getHttpServer()).get('/api/v1/files/local/docs/..%2F..%2Fpackage.json').set('Authorization', `Bearer ${adminToken}`).expect(404);

    const ownerRead = await request(app.getHttpServer()).get(docUrl).set('Authorization', `Bearer ${ownerAToken}`).expect(200);
    expect(ownerRead.headers['content-disposition']).toContain('attachment');
    expect(ownerRead.headers['x-content-type-options']).toBe('nosniff');
    await request(app.getHttpServer()).get(docUrl).set('Authorization', `Bearer ${adminToken}`).expect(200);
  });

  it('sanitizes plain text, omits secrets/hashes, and scrubs 500 stack details in production', async () => {
    const mePatch = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${guestAToken}`)
      .send({ name: '<script>x</script>Aman' })
      .expect(200);
    expect(mePatch.body.name).toBe('xAman');
    expect(mePatch.body.name).not.toContain('<script>');
    expect(mePatch.body.passwordHash).toBeUndefined();

    const cb = await request(app.getHttpServer())
      .post('/api/v1/callbacks')
      .send({ name: '<b>Rita</b>', phone: '+919876540001', topic: '<img src=x>Pool query' })
      .expect(201);
    createdCallbackIds.push(cb.body.id as string);

    process.env.NODE_ENV = 'production';
    const errRes = await request(app.getHttpServer()).get('/api/v1/__test-errors/boom').expect(500);
    expect(errRes.body.message).toBe('Internal server error');
    expect(JSON.stringify(errRes.body)).not.toContain('SECRET_DB_CONNECTION_STRING_LEAK');
  });
});
