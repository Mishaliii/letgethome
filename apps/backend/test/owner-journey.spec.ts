import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { UserRole } from '@letgethome/types';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { signUserAccessToken } from '../src/modules/auth/auth-token.util.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('Owner Journey Stages, Enforcement, Masking & Earnings (owner-journey)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const runId = Date.now();
  const createdUserIds: string[] = [];
  const createdOwnerIds: string[] = [];
  const createdPropIds: string[] = [];
  const createdBookingIds: string[] = [];
  const createdDocIds: string[] = [];
  const uploadedFiles: string[] = [];

  const mockMailer: MailerProvider = {
    async sendOtp() {},
    async sendGiftCard() {},
    async sendEmail() {},
  };

  async function seedOwner(tag: string, status: 'PENDING' | 'APPROVED' | 'SUSPENDED', reason?: string) {
    const email = `oj-${tag}-${runId}@letgethome.com`;
    const user = await prisma.client.user.create({
      data: {
        email,
        name: `Owner ${tag}`,
        role: UserRole.OWNER,
        referralCode: `OJO${tag.toUpperCase()}${String(runId).slice(-5)}`,
        emailVerifiedAt: new Date(),
      },
    });
    createdUserIds.push(user.id);
    const owner = await prisma.client.ownerProfile.create({
      data: {
        userId: user.id,
        businessName: `Biz ${tag}`,
        status,
        rejectionReason: reason ?? null,
        approvedAt: status === 'APPROVED' ? new Date() : null,
      },
    });
    createdOwnerIds.push(owner.id);
    return {
      user,
      owner,
      token: signUserAccessToken({ id: user.id, email: user.email, role: UserRole.OWNER }),
    };
  }

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-oj';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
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
      if (createdUserIds.length > 0) {
        await prisma.client.auditLog.deleteMany({ where: { actorId: { in: createdUserIds } } });
        await prisma.client.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    } finally {
      await app.close();
    }
  });

  it('blocks PENDING & SUSPENDED owners on server and guides Stage 1 -> Stage 2 -> Stage 3 -> Stage 5', async () => {
    const oPend = await seedOwner('pend', 'PENDING');
    const oSusp = await seedOwner('susp', 'SUSPENDED', 'Policy violation');
    const oLive = await seedOwner('live', 'APPROVED');
    const oOther = await seedOwner('other', 'APPROVED');
    const area = await prisma.client.area.findFirstOrThrow();

    // Stage 1: PENDING owner overview allowed, property/bookings/ledger blocked (403)
    const ov1 = await request(app.getHttpServer())
      .get('/api/v1/owner/overview')
      .set('Authorization', `Bearer ${oPend.token}`)
      .expect(200);
    expect(ov1.body.stage).toBe('AWAITING_APPROVAL');
    await request(app.getHttpServer())
      .post('/api/v1/owner/properties')
      .set('Authorization', `Bearer ${oPend.token}`)
      .send({ name: 'Nope', type: 'HOMESTAY', description: 'Test description 12345', addressLine: 'Kochi', cityId: area.cityId, areaId: area.id, lat: 9.97, lng: 76.28 })
      .expect(403);

    // Stage 7: SUSPENDED owner overview shows SUSPENDED + blocked with suspended message
    const ovSusp = await request(app.getHttpServer())
      .get('/api/v1/owner/overview')
      .set('Authorization', `Bearer ${oSusp.token}`)
      .expect(200);
    expect(ovSusp.body.stage).toBe('SUSPENDED');
    expect(ovSusp.body.rejectionReason).toBe('Policy violation');
    const suspBlock = await request(app.getHttpServer())
      .post('/api/v1/owner/properties')
      .set('Authorization', `Bearer ${oSusp.token}`)
      .send({ name: 'Nope', type: 'HOMESTAY', description: 'Test description 12345', addressLine: 'Kochi', cityId: area.cityId, areaId: area.id, lat: 9.97, lng: 76.28 })
      .expect(403);
    expect(String(suspBlock.body.message).toLowerCase()).toContain('suspended');

    // Stage 2 -> Stage 3: APPROVED without phone/bank/KYC starts in COMPLETE_PROFILE_KYC, bank saves masked only
    const ov2 = await request(app.getHttpServer())
      .get('/api/v1/owner/overview')
      .set('Authorization', `Bearer ${oLive.token}`)
      .expect(200);
    expect(ov2.body.stage).toBe('COMPLETE_PROFILE_KYC');

    const profRes = await request(app.getHttpServer())
      .patch('/api/v1/owner/profile')
      .set('Authorization', `Bearer ${oLive.token}`)
      .send({
        phone: '+919988776601',
        bankAccountJson: { accountHolder: 'Owner Live', ifsc: 'sbin0001234', accountNumber: '123456789012' },
      })
      .expect(200);
    expect(profRes.body.bankAccountJson.accountLast4).toBe('9012');
    expect(profRes.body.bankAccountJson.maskedAccount).toBe('••••••9012');
    expect(JSON.stringify(profRes.body)).not.toContain('123456789012');

    const up = await request(app.getHttpServer())
      .post('/api/v1/files/upload?folder=docs')
      .set('Authorization', `Bearer ${oLive.token}`)
      .attach('file', PNG_1X1, 'kyc.png')
      .expect(201);
    uploadedFiles.push(up.body.storageKey as string);
    const docRes = await request(app.getHttpServer())
      .post('/api/v1/owner/documents')
      .set('Authorization', `Bearer ${oLive.token}`)
      .send({ docType: 'BUSINESS_ID', storageKey: up.body.storageKey })
      .expect(201);
    createdDocIds.push(docRes.body.id as string);

    const ov3 = await request(app.getHttpServer())
      .get('/api/v1/owner/overview')
      .set('Authorization', `Bearer ${oLive.token}`)
      .expect(200);
    expect(ov3.body.stage).toBe('READY_TO_ADD_PROPERTY');

    // Create property + room + booking, verify isolation against oOther & masked guest email + admin_settings rates
    const prop = await prisma.client.property.create({
      data: {
        ownerId: oLive.owner.id, cityId: area.cityId, areaId: area.id,
        referenceCode: `LGH-OJ-${runId}`, name: 'Live Journey Stay', type: 'HOMESTAY',
        description: 'Live journey test property', addressLine: 'Fort Kochi', lat: 9.96, lng: 76.24, status: 'ACTIVE',
      },
    });
    createdPropIds.push(prop.id);
    const room = await prisma.client.room.create({
      data: { propertyId: prop.id, name: 'Suite', roomType: 'SUITE', maxGuests: 2, bedSummary: '1 King', bathSummary: '1 Bath' },
    });
    const plan = await prisma.client.ratePlan.create({
      data: { roomId: room.id, type: 'HOURLY', slotHours: 3, pricePaise: 100000, activeDays: [0, 1, 2, 3, 4, 5, 6], isActive: true },
    });
    const guestUser = await prisma.client.user.create({
      data: { email: `oj-guest-${runId}@example.com`, name: 'Guest One', role: UserRole.GUEST, referralCode: `OJG${String(runId).slice(-6)}` },
    });
    createdUserIds.push(guestUser.id);
    const bk = await prisma.client.booking.create({
      data: {
        referenceCode: `LGH-OJBK-${runId}`, guestId: guestUser.id, roomId: room.id, ratePlanId: plan.id,
        bookingType: 'HOURLY', startAt: new Date(Date.now() + 3600_000), endAt: new Date(Date.now() + 4 * 3600_000),
        bufferEndAt: new Date(Date.now() + 5 * 3600_000), baseAmountPaise: 100000, gstPaise: 12000,
        totalAmountPaise: 112000, commissionPaise: 15000, status: 'CONFIRMED',
      },
    });
    createdBookingIds.push(bk.id);

    // Other owner sees 0 of oLive's bookings/properties and cannot edit or fetch oLive's KYC doc
    const otherBks = await request(app.getHttpServer())
      .get('/api/v1/owner/bookings')
      .set('Authorization', `Bearer ${oOther.token}`)
      .expect(200);
    expect(otherBks.body).toHaveLength(0);
    await request(app.getHttpServer())
      .patch(`/api/v1/owner/properties/${prop.id}`)
      .set('Authorization', `Bearer ${oOther.token}`)
      .send({ name: 'Steal Stay' })
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/files/local/${up.body.storageKey}`)
      .set('Authorization', `Bearer ${oOther.token}`)
      .expect(403);

    const bksRes = await request(app.getHttpServer())
      .get(`/api/v1/owner/bookings?status=CONFIRMED&propertyId=${prop.id}`)
      .set('Authorization', `Bearer ${oLive.token}`)
      .expect(200);
    expect(bksRes.body).toHaveLength(1);
    expect(bksRes.body[0].guestEmail).not.toBe(guestUser.email);
    expect(bksRes.body[0].guestEmail).toContain('***@example.com');

    const ldgRes = await request(app.getHttpServer())
      .get('/api/v1/owner/ledger')
      .set('Authorization', `Bearer ${oLive.token}`)
      .expect(200);
    expect(ldgRes.body.summary.grossPaise).toBe(100000);
    expect(ldgRes.body.summary.commissionPaise).toBe(15000);
    expect(ldgRes.body.summary.gstPaise).toBe(12000);
    expect(ldgRes.body.summary.netPaise).toBe(85000);
    expect(typeof ldgRes.body.summary.commissionBps).toBe('number');
    expect(typeof ldgRes.body.summary.gstRateBps).toBe('number');
  });
});
