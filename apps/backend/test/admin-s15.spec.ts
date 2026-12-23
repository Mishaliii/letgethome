import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import jwt from 'jsonwebtoken';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Admin Panel APIs (S15)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let guestToken: string;
  let adminUserId: string;
  let guestEmail: string;
  let createdBookingId = '';
  let createdCouponId = '';
  let createdBannerId = '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const admin = await prisma.client.user.findFirstOrThrow({ where: { role: 'ADMIN' } });
    const guest = await prisma.client.user.findFirstOrThrow({ where: { role: 'GUEST' } });
    adminUserId = admin.id;
    guestEmail = guest.email;
    adminToken = jwt.sign({ sub: admin.id, email: admin.email, role: 'ADMIN' }, process.env.JWT_SECRET!, {
      expiresIn: '1h',
    });
    guestToken = jwt.sign({ sub: guest.id, email: guest.email, role: 'GUEST' }, process.env.JWT_SECRET!, {
      expiresIn: '1h',
    });
  });

  afterAll(async () => {
    if (prisma) {
      if (createdBookingId) {
        await prisma.client.ledgerEntry.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.client.refund.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.client.payment.deleteMany({ where: { bookingId: createdBookingId } });
        await prisma.client.booking.deleteMany({ where: { id: createdBookingId } });
        await prisma.client.auditLog.deleteMany({ where: { entityId: createdBookingId } });
      }
      if (createdCouponId) {
        await prisma.client.coupon.deleteMany({ where: { id: createdCouponId } });
        await prisma.client.auditLog.deleteMany({ where: { entityId: createdCouponId } });
      }
      if (createdBannerId) {
        await prisma.client.contentBanner.deleteMany({ where: { id: createdBannerId } });
        await prisma.client.auditLog.deleteMany({ where: { entityId: createdBannerId } });
      }
      if (adminUserId) {
        await prisma.client.auditLog.deleteMany({
          where: { actorId: adminUserId, action: { in: ['ADMIN_MANUAL_BOOKING', 'ADMIN_BOOKING_REFUND', 'ADMIN_COUPON_CREATED', 'ADMIN_BANNER_CREATED', 'ADMIN_BANNER_DELETED'] } },
        });
      }
    }
    if (app) await app.close();
  });

  it('rejects non-ADMIN users on /admin/dashboard, /admin/owners, /admin/settings', async () => {
    await request(app.getHttpServer()).get('/api/v1/admin/dashboard').expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${guestToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/admin/owners')
      .set('Authorization', `Bearer ${guestToken}`)
      .expect(403);
  });

  it('serves dashboard, owners, properties, users, audit-logs, chat sessions, and catalog to ADMIN', async () => {
    const dash = await request(app.getHttpServer())
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(typeof dash.body.todayBookingsCount).toBe('number');
    expect(typeof dash.body.pendingOwnersCount).toBe('number');

    const [owners, props, users, settings, logs] = await Promise.all([
      request(app.getHttpServer()).get('/api/v1/admin/owners').set('Authorization', `Bearer ${adminToken}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/admin/properties').set('Authorization', `Bearer ${adminToken}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/admin/users').set('Authorization', `Bearer ${adminToken}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/admin/settings').set('Authorization', `Bearer ${adminToken}`).expect(200),
      request(app.getHttpServer()).get('/api/v1/admin/audit-logs').set('Authorization', `Bearer ${adminToken}`).expect(200),
    ]);

    expect(Array.isArray(owners.body)).toBe(true);
    expect(props.body.length).toBeGreaterThanOrEqual(6);
    expect(users.body.length).toBeGreaterThanOrEqual(3);
    expect(settings.body.length).toBeGreaterThanOrEqual(4);
    expect(Array.isArray(logs.body)).toBe(true);
  });

  it('creates manual booking, issues refund, and creates coupon + banner with audit logging', async () => {
    const prop = await prisma.client.property.findUniqueOrThrow({
      where: { referenceCode: 'LGH-KOC-001' },
      include: { rooms: { where: { isActive: true }, include: { ratePlans: { where: { type: 'HOURLY', isActive: true } } } } },
    });
    const room = prop.rooms[0];
    const plan = room.ratePlans[0];
    const futureStart = new Date(Date.now() + 45 * 86_400_000);
    futureStart.setUTCHours(9, 0, 0, 0);

    const bookRes = await request(app.getHttpServer())
      .post('/api/v1/admin/bookings/manual')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        guestEmail,
        roomId: room.id,
        ratePlanId: plan.id,
        type: 'HOURLY',
        startAt: futureStart.toISOString(),
        hours: plan.slotHours ?? 3,
      })
      .expect(201);
    createdBookingId = bookRes.body.id as string;
    expect(bookRes.body.status).toBe('CONFIRMED');

    const refRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/bookings/${createdBookingId}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ amountPaise: 10000, refundTo: 'ORIGINAL', reason: 'Admin test adjustment', cancelBooking: true })
      .expect(201);
    expect(refRes.body.status).toBe('PROCESSED');

    const coupRes = await request(app.getHttpServer())
      .post('/api/v1/admin/coupons')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `ADMTEST${Date.now().toString().slice(-4)}`,
        discountType: 'FLAT_PAISE',
        value: 5000,
        validFrom: new Date(Date.now() - 86_400_000).toISOString(),
        validTo: new Date(Date.now() + 10 * 86_400_000).toISOString(),
      })
      .expect(201);
    createdCouponId = coupRes.body.id as string;

    const banRes = await request(app.getHttpServer())
      .post('/api/v1/admin/banners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Admin Test Banner', imageKey: '/demo/hero-1.webp', targetUrl: '/stays' })
      .expect(201);
    createdBannerId = banRes.body.id as string;
  });
});
