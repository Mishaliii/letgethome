import dotenv from 'dotenv';
import crypto from 'node:crypto';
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

describe('Bookings, Payments, Ledger & Cancellation (S05)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  const runId = Date.now();
  const guest1Email = `book-g1-${runId}@letgethome.com`;
  const guest2Email = `book-g2-${runId}@letgethome.com`;
  const createdBookingIds: string[] = [];
  const createdIdempKeys: string[] = [];
  const originalCronSecret = process.env.CRON_SECRET;

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      sentOtps.set(email, code);
    },
    async sendGiftCard() {},
    async sendEmail() {},
  };

  async function loginGuest(email: string): Promise<string> {
    await prisma.client.otpCode.deleteMany({ where: { email } });
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email }).expect(200);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email, code: sentOtps.get(email) })
      .expect(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-s05';
    process.env.CRON_SECRET = 'test-cron-secret-s05';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.client.otpCode.deleteMany({ where: { requestIp: { in: ['::ffff:127.0.0.1', '127.0.0.1', '::1'] } } });
  });

  afterAll(async () => {
    try {
      if (createdBookingIds.length > 0) {
        await prisma.client.ledgerEntry.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.refund.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.payment.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.job.deleteMany({
          where: {
            OR: createdBookingIds.map((id) => ({ payload: { path: ['bookingId'], equals: id } })),
          },
        });
        await prisma.client.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
      }
      if (createdIdempKeys.length > 0) {
        await prisma.client.idempotencyKey.deleteMany({ where: { key: { in: createdIdempKeys } } });
      }
      await prisma.client.otpCode.deleteMany({ where: { email: { in: [guest1Email, guest2Email] } } });
      await prisma.client.user.deleteMany({ where: { email: { in: [guest1Email, guest2Email] } } });
    } finally {
      process.env.CRON_SECRET = originalCronSecret;
      await app.close();
    }
  });

  it('handles quote, concurrent race (1 wins), webhook idempotency, ledger, guest ID, and free refund', async () => {
    const g1Token = await loginGuest(guest1Email);
    const g2Token = await loginGuest(guest2Email);

    const plan = await prisma.client.ratePlan.findFirstOrThrow({
      where: { type: 'HOURLY', slotHours: 3, isActive: true, room: { property: { status: 'ACTIVE' } } },
    });

    const startAt = '2027-06-10T10:00:00.000Z';
    const quoteRes = await request(app.getHttpServer())
      .post('/api/v1/bookings/quote')
      .send({ roomId: plan.roomId, ratePlanId: plan.id, type: 'HOURLY', startAt, hours: 3 })
      .expect(200);
    expect(quoteRes.body.baseAmountPaise).toBe(plan.pricePaise);
    expect(quoteRes.body.totalAmountPaise).toBeGreaterThan(plan.pricePaise);

    // Concurrent booking race on same room & slot
    const k1 = `race-1-${runId}`;
    const k2 = `race-2-${runId}`;
    const [r1, r2] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${g1Token}`)
        .set('Idempotency-Key', k1)
        .send({ roomId: plan.roomId, ratePlanId: plan.id, type: 'HOURLY', startAt, hours: 3 }),
      request(app.getHttpServer())
        .post('/api/v1/bookings')
        .set('Authorization', `Bearer ${g2Token}`)
        .set('Idempotency-Key', k2)
        .send({ roomId: plan.roomId, ratePlanId: plan.id, type: 'HOURLY', startAt, hours: 3 }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const winnerRes = r1.status === 201 ? r1 : r2;
    const winnerToken = r1.status === 201 ? g1Token : g2Token;
    const bookingId = winnerRes.body.id as string;
    createdBookingIds.push(bookingId);

    // Create payment order & send signed webhook twice (duplicate webhook idempotency)
    const orderRes = await request(app.getHttpServer())
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ bookingId })
      .expect(201);

    const webhookBody = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: `mock_pay_${runId}`, order_id: orderRes.body.providerOrderId } } },
    });
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'mock-webhook-secret';
    const sig = crypto.createHmac('sha256', secret).update(webhookBody).digest('hex');
    const eventId = `evt_${runId}`;
    createdIdempKeys.push(`webhook:${eventId}`);

    await request(app.getHttpServer())
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', 'bad-sig')
      .set('Content-Type', 'application/json')
      .send(webhookBody)
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', sig)
      .set('x-razorpay-event-id', eventId)
      .set('Content-Type', 'application/json')
      .send(webhookBody)
      .expect(200);

    // Duplicate webhook must be idempotent
    await request(app.getHttpServer())
      .post('/api/v1/payments/webhook')
      .set('x-razorpay-signature', sig)
      .set('x-razorpay-event-id', eventId)
      .set('Content-Type', 'application/json')
      .send(webhookBody)
      .expect(200);

    await new Promise((r) => setTimeout(r, 300));
    const ledgerAfterConfirm = await prisma.client.ledgerEntry.findMany({ where: { bookingId } });
    expect(ledgerAfterConfirm.length).toBe(2);

    // Post-booking guest ID capture
    await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bookingId}/guest-id`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ guestIdType: 'AADHAAR', guestIdNumber: 'XXXX-1234' })
      .expect(200);

    // Free cancellation (> 2 hours before startAt)
    const cancelRes = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .set('Idempotency-Key', `cancel-${runId}`)
      .expect(200);
    expect(cancelRes.body.freeCancellation).toBe(true);
    expect(cancelRes.body.refundPaise).toBe(quoteRes.body.totalAmountPaise);

    await new Promise((r) => setTimeout(r, 300));
    const ledgerAfterCancel = await prisma.client.ledgerEntry.findMany({ where: { bookingId } });
    expect(ledgerAfterCancel.length).toBe(3);
  });

  it('releases expired hold via POST /api/v1/jobs/run and applies late cancellation refund=0', async () => {
    const g1Token = await loginGuest(guest1Email);
    const plan = await prisma.client.ratePlan.findFirstOrThrow({
      where: { type: 'HOURLY', slotHours: 3, isActive: true, room: { property: { status: 'ACTIVE' } } },
    });

    const holdStart = new Date(Date.now() + 30 * 60_000).toISOString();
    const holdRes = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${g1Token}`)
      .set('Idempotency-Key', `exp-${runId}`)
      .send({ roomId: plan.roomId, ratePlanId: plan.id, type: 'HOURLY', startAt: holdStart, hours: 3 })
      .expect(201);
    const holdId = holdRes.body.id as string;
    createdBookingIds.push(holdId);

    // Fast-forward hold_expires_at and job.runAt to the past
    const past = new Date(Date.now() - 5_000);
    await prisma.client.booking.update({ where: { id: holdId }, data: { holdExpiresAt: past } });
    await prisma.client.job.updateMany({
      where: { payload: { path: ['bookingId'], equals: holdId } },
      data: { runAt: past },
    });

    await request(app.getHttpServer())
      .post('/api/v1/jobs/run')
      .set('x-cron-secret', 'test-cron-secret-s05')
      .expect(200);

    const expiredBooking = await prisma.client.booking.findUniqueOrThrow({ where: { id: holdId } });
    expect(expiredBooking.status).toBe('CANCELLED');

    // Re-book same slot -> confirm via mock -> late cancel (< 2h before start) -> refundPaise = 0
    const b2Res = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${g1Token}`)
      .set('Idempotency-Key', `late-${runId}`)
      .send({ roomId: plan.roomId, ratePlanId: plan.id, type: 'HOURLY', startAt: holdStart, hours: 3 })
      .expect(201);
    createdBookingIds.push(b2Res.body.id);

    const orderRes = await request(app.getHttpServer())
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${g1Token}`)
      .send({ bookingId: b2Res.body.id })
      .expect(201);
    await request(app.getHttpServer()).get(orderRes.body.mockSuccessUrl).expect(200);

    const lateCancel = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${b2Res.body.id}/cancel`)
      .set('Authorization', `Bearer ${g1Token}`)
      .set('Idempotency-Key', `late-cancel-${runId}`)
      .expect(200);
    expect(lateCancel.body.freeCancellation).toBe(false);
    expect(lateCancel.body.refundPaise).toBe(0);
  });
});
