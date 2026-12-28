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
import {
  assertSafePaymentStartup,
  isDemoPaymentsAllowed,
} from '../src/modules/payments/payment-mode.util.js';
import { RazorpayPaymentProvider } from '../src/modules/payments/razorpay-payment.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Demo Payments & Razorpay Guardrails', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  const runId = Date.now();
  const guestEmail = `demo-pay-${runId}@letgethome.com`;
  const createdBookingIds: string[] = [];
  const createdIdempKeys: string[] = [];

  const origNodeEnv = process.env.NODE_ENV;
  const origDemoPayments = process.env.DEMO_PAYMENTS;
  const origProvider = process.env.PAYMENT_PROVIDER;
  const origRzpId = process.env.RAZORPAY_KEY_ID;
  const origRzpSecret = process.env.RAZORPAY_KEY_SECRET;
  const origWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      sentOtps.set(email, code);
    },
    async sendGiftCard() {},
    async sendEmail() {},
  };

  async function loginGuest(): Promise<string> {
    await prisma.client.otpCode.deleteMany({ where: { email: guestEmail } });
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: guestEmail }).expect(200);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: guestEmail, code: sentOtps.get(guestEmail) })
      .expect(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-demo-pay';
    process.env.PAYMENT_PROVIDER = 'MOCK';
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.client.otpCode.deleteMany({
      where: { requestIp: { in: ['::ffff:127.0.0.1', '127.0.0.1', '::1'] } },
    });
  });

  afterEach(() => {
    process.env.NODE_ENV = origNodeEnv;
    if (origDemoPayments === undefined) delete process.env.DEMO_PAYMENTS;
    else process.env.DEMO_PAYMENTS = origDemoPayments;
    if (origProvider === undefined) delete process.env.PAYMENT_PROVIDER;
    else process.env.PAYMENT_PROVIDER = origProvider;
    if (origRzpId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = origRzpId;
    if (origRzpSecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = origRzpSecret;
    if (origWebhookSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = origWebhookSecret;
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
      await prisma.client.otpCode.deleteMany({ where: { email: guestEmail } });
      await prisma.client.user.deleteMany({ where: { email: guestEmail } });
    } finally {
      await app.close();
    }
  });

  it('refuses DEMO_PAYMENTS=true when PAYMENT_PROVIDER=RAZORPAY or Razorpay keys exist', () => {
    expect(() =>
      assertSafePaymentStartup({ PAYMENT_PROVIDER: 'RAZORPAY', DEMO_PAYMENTS: 'true' } as NodeJS.ProcessEnv),
    ).toThrow(/DEMO_PAYMENTS/i);

    expect(() =>
      assertSafePaymentStartup({
        PAYMENT_PROVIDER: 'MOCK',
        RAZORPAY_KEY_ID: 'rzp_test_12345',
        DEMO_PAYMENTS: 'true',
      } as NodeJS.ProcessEnv),
    ).toThrow(/DEMO_PAYMENTS/i);

    expect(
      isDemoPaymentsAllowed('MOCK', { NODE_ENV: 'production', DEMO_PAYMENTS: 'true' } as NodeJS.ProcessEnv),
    ).toBe(true);
    expect(
      isDemoPaymentsAllowed('MOCK', { NODE_ENV: 'production', DEMO_PAYMENTS: 'false' } as NodeJS.ProcessEnv),
    ).toBe(false);
    expect(isDemoPaymentsAllowed('MOCK', { NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toBe(false);
    expect(
      isDemoPaymentsAllowed('MOCK', {
        NODE_ENV: 'production',
        DEMO_PAYMENTS: 'true',
        RAZORPAY_KEY_SECRET: 'rzp_sec',
      } as NodeJS.ProcessEnv),
    ).toBe(false);
    expect(
      isDemoPaymentsAllowed('RAZORPAY', { NODE_ENV: 'production', DEMO_PAYMENTS: 'true' } as NodeJS.ProcessEnv),
    ).toBe(false);
  });

  it('allows mock payment in production when DEMO_PAYMENTS=true and blocks when false or unset', async () => {
    const token = await loginGuest();
    const plan = await prisma.client.ratePlan.findFirstOrThrow({
      where: { type: 'HOURLY', slotHours: 3, isActive: true, room: { property: { status: 'ACTIVE' } } },
    });

    process.env.NODE_ENV = 'production';
    process.env.DEMO_PAYMENTS = 'true';

    const cfgOn = await request(app.getHttpServer()).get('/api/v1/payments/config').expect(200);
    expect(cfgOn.body).toEqual({ provider: 'MOCK', demoPaymentsEnabled: true });

    const idempKey = `demo-pay-on-${runId}`;
    createdIdempKeys.push(idempKey);
    const bookingRes = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', idempKey)
      .send({
        roomId: plan.roomId,
        ratePlanId: plan.id,
        type: 'HOURLY',
        startAt: '2027-07-15T10:00:00.000Z',
        hours: 3,
      })
      .expect(201);
    const bookingId = bookingRes.body.id as string;
    createdBookingIds.push(bookingId);

    const orderRes = await request(app.getHttpServer())
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ bookingId })
      .expect(201);
    expect(orderRes.body.mockSuccessUrl).toContain(orderRes.body.providerOrderId);

    // Disable DEMO_PAYMENTS in production -> mock endpoint & config must block
    process.env.DEMO_PAYMENTS = 'false';
    const cfgOff = await request(app.getHttpServer()).get('/api/v1/payments/config').expect(200);
    expect(cfgOff.body).toEqual({ provider: 'MOCK', demoPaymentsEnabled: false });

    await request(app.getHttpServer())
      .get(`/api/v1/payments/mock/success/${orderRes.body.providerOrderId}`)
      .expect(400);

    delete process.env.DEMO_PAYMENTS;
    await request(app.getHttpServer())
      .get(`/api/v1/payments/mock/success/${orderRes.body.providerOrderId}`)
      .expect(400);

    // Re-enable DEMO_PAYMENTS=true -> mock completion succeeds and writes ledger entries
    process.env.DEMO_PAYMENTS = 'true';
    const successRes = await request(app.getHttpServer())
      .get(`/api/v1/payments/mock/success/${orderRes.body.providerOrderId}`)
      .expect(200);
    expect(successRes.body.status).toBe('CONFIRMED');

    await new Promise((r) => setTimeout(r, 300));
    const ledger = await prisma.client.ledgerEntry.findMany({ where: { bookingId } });
    expect(ledger.length).toBe(2);
  });

  it('verifies Razorpay test-mode order creation and webhook HMAC SHA-256 signatures', async () => {
    process.env.RAZORPAY_KEY_ID = 'rzp_test_demo123456';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_secret_123456';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_whsec_test_123456';

    const rzp = new RazorpayPaymentProvider();
    let capturedOrderPayload: Record<string, unknown> | undefined;
    (rzp as unknown as { getClient: () => unknown }).getClient = () => ({
      orders: {
        create: async (payload: Record<string, unknown>) => {
          capturedOrderPayload = payload;
          return { id: 'order_test_999', amount: payload.amount, currency: payload.currency };
        },
      },
    });

    const order = await rzp.createOrder(149900, 'LGH-TEST-001');
    expect(capturedOrderPayload).toEqual({
      amount: 149900,
      currency: 'INR',
      receipt: 'LGH-TEST-001',
    });
    expect(order).toEqual({ providerOrderId: 'order_test_999' });

    const body = Buffer.from(JSON.stringify({ event: 'payment.captured', payload: { ok: true } }));
    const validSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(body)
      .digest('hex');

    expect(rzp.verifyWebhookSignature(body, validSig)).toBe(true);
    expect(rzp.verifyWebhookSignature(body, '0'.repeat(validSig.length))).toBe(false);
    expect(rzp.verifyWebhookSignature(body, 'invalid')).toBe(false);
  });
});
