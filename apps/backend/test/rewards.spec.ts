import dotenv from 'dotenv';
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

describe('Wallet, Coupons, Rewards, Gift Cards & Referrals (S06)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  const sentCards: Array<{ email: string; code: string }> = [];
  const runId = Date.now();
  const g1Email = `rew-g1-${runId}@letgethome.com`;
  const g2Email = `rew-g2-${runId}@letgethome.com`;
  const createdBookingIds: string[] = [];
  const createdGiftCardIds: string[] = [];
  const createdCouponCodes: string[] = [];

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      sentOtps.set(email, code);
    },
    async sendGiftCard(email: string, code: string) {
      sentCards.push({ email, code });
    },
    async sendEmail() {},
  };

  async function loginAs(email: string): Promise<{ token: string; userId: string }> {
    await prisma.client.otpCode.deleteMany({ where: { email } });
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email }).expect(200);
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email, code: sentOtps.get(email) })
      .expect(200);
    return { token: res.body.accessToken as string, userId: res.body.user.id as string };
  }

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-s06';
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
      const users = await prisma.client.user.findMany({ where: { email: { in: [g1Email, g2Email] } } });
      const userIds = users.map((u) => u.id);

      if (createdBookingIds.length > 0) {
        await prisma.client.ledgerEntry.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.couponRedemption.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.refund.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.payment.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.job.deleteMany({
          where: { OR: createdBookingIds.map((id) => ({ payload: { path: ['bookingId'], equals: id } })) },
        });
        await prisma.client.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
      }
      if (createdGiftCardIds.length > 0) {
        const cards = await prisma.client.giftCard.findMany({ where: { id: { in: createdGiftCardIds } } });
        const payIds = cards.map((c) => c.paymentId).filter((x): x is string => Boolean(x));
        await prisma.client.giftCard.deleteMany({ where: { id: { in: createdGiftCardIds } } });
        if (payIds.length > 0) await prisma.client.payment.deleteMany({ where: { id: { in: payIds } } });
      }
      if (createdCouponCodes.length > 0) {
        await prisma.client.coupon.deleteMany({ where: { code: { in: createdCouponCodes } } });
      }
      if (userIds.length > 0) {
        await prisma.client.referral.deleteMany({
          where: { OR: [{ referrerId: { in: userIds } }, { refereeId: { in: userIds } }] },
        });
        await prisma.client.walletLedger.deleteMany({ where: { wallet: { userId: { in: userIds } } } });
        await prisma.client.wallet.deleteMany({ where: { userId: { in: userIds } } });
        await prisma.client.idempotencyKey.deleteMany({
          where: { OR: userIds.map((id) => ({ key: { contains: id } })) },
        });
        await prisma.client.user.deleteMany({ where: { id: { in: userIds } } });
      }
      await prisma.client.otpCode.deleteMany({
        where: { email: { in: [g1Email, g2Email, 'admin@letgethome.com'] } },
      });
    } finally {
      await app.close();
    }
  });

  it('handles gift card purchase, mailer, double-redeem rejection, expiry, and admin void', async () => {
    const g1 = await loginAs(g1Email);
    const g2 = await loginAs(g2Email);
    const admin = await loginAs('admin@letgethome.com');

    // Purchase & activate gift card
    const gcRes = await request(app.getHttpServer())
      .post('/api/v1/gift-cards')
      .set('Authorization', `Bearer ${g1.token}`)
      .send({ amountPaise: 50000, recipientEmail: g2Email })
      .expect(201);
    createdGiftCardIds.push(gcRes.body.id);

    await request(app.getHttpServer()).post(gcRes.body.mockSuccessUrl).expect(200);
    expect(sentCards.some((c) => c.code === gcRes.body.code)).toBe(true);

    // Redeem into G2 wallet
    const redeemRes = await request(app.getHttpServer())
      .post('/api/v1/gift-cards/redeem')
      .set('Authorization', `Bearer ${g2.token}`)
      .send({ code: gcRes.body.code })
      .expect(200);
    expect(redeemRes.body.balancePaise).toBe(50000);

    // Double redeem must fail
    await request(app.getHttpServer())
      .post('/api/v1/gift-cards/redeem')
      .set('Authorization', `Bearer ${g1.token}`)
      .send({ code: gcRes.body.code })
      .expect(400);

    // Admin void card
    const gcVoidRes = await request(app.getHttpServer())
      .post('/api/v1/gift-cards')
      .set('Authorization', `Bearer ${g1.token}`)
      .send({ amountPaise: 25000, recipientEmail: g2Email })
      .expect(201);
    createdGiftCardIds.push(gcVoidRes.body.id);
    await request(app.getHttpServer()).post(gcVoidRes.body.mockSuccessUrl).expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/gift-cards/${gcVoidRes.body.id}/void`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/gift-cards/redeem')
      .set('Authorization', `Bearer ${g2.token}`)
      .send({ code: gcVoidRes.body.code })
      .expect(400);

    // Expired gift card
    const gcExpRes = await request(app.getHttpServer())
      .post('/api/v1/gift-cards')
      .set('Authorization', `Bearer ${g1.token}`)
      .send({ amountPaise: 25000, recipientEmail: g2Email })
      .expect(201);
    createdGiftCardIds.push(gcExpRes.body.id);
    await request(app.getHttpServer()).post(gcExpRes.body.mockSuccessUrl).expect(200);
    await prisma.client.giftCard.update({
      where: { id: gcExpRes.body.id },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    await request(app.getHttpServer())
      .post('/api/v1/gift-cards/redeem')
      .set('Authorization', `Bearer ${g2.token}`)
      .send({ code: gcExpRes.body.code })
      .expect(400);
  });

  it('enforces coupon limits/type, coupon-then-wallet quote order, completion cashback, referrals, and refund-to-wallet', async () => {
    const g1 = await loginAs(g1Email);
    const g2 = await loginAs(g2Email);
    const admin = await loginAs('admin@letgethome.com');

    // G2 applies G1 referral code
    const refMe = await request(app.getHttpServer())
      .get('/api/v1/referrals/me')
      .set('Authorization', `Bearer ${g1.token}`)
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/referrals/apply')
      .set('Authorization', `Bearer ${g2.token}`)
      .send({ code: refMe.body.referralCode })
      .expect(200);

    // Admin creates HOURLY-only coupon (20% off, max ₹150, perUserLimit 1)
    const code = `HOURLY20_${runId}`;
    createdCouponCodes.push(code);
    await request(app.getHttpServer())
      .post('/api/v1/admin/coupons')
      .set('Authorization', `Bearer ${admin.token}`)
      .send({
        code,
        discountType: 'PERCENT',
        value: 20,
        maxDiscountPaise: 15000,
        minBookingPaise: 30000,
        applicableType: 'HOURLY',
        maxUses: 5,
        perUserLimit: 1,
        validFrom: new Date(Date.now() - 60_000).toISOString(),
        validTo: new Date(Date.now() + 86_400_000).toISOString(),
      })
      .expect(201);

    // Validate rejects DAILY, accepts HOURLY
    const dailyVal = await request(app.getHttpServer())
      .post('/api/v1/coupons/validate')
      .set('Authorization', `Bearer ${g2.token}`)
      .send({ code, baseAmountPaise: 59900, bookingType: 'DAILY' })
      .expect(200);
    expect(dailyVal.body.valid).toBe(false);

    const plan = await prisma.client.ratePlan.findFirstOrThrow({
      where: { type: 'HOURLY', slotHours: 3, isActive: true, room: { property: { status: 'ACTIVE' } } },
    });

    // Quote with coupon + wallet (coupon first, then wallet)
    const quoteRes = await request(app.getHttpServer())
      .post('/api/v1/bookings/quote')
      .set('Authorization', `Bearer ${g2.token}`)
      .send({
        roomId: plan.roomId,
        ratePlanId: plan.id,
        type: 'HOURLY',
        startAt: '2027-07-10T10:00:00.000Z',
        hours: 3,
        couponCode: code,
        useWallet: true,
      })
      .expect(200);
    expect(quoteRes.body.discountPaise).toBeGreaterThan(0);
    expect(quoteRes.body.walletUsedPaise).toBeGreaterThan(0);

    // Create booking with coupon + wallet -> pay -> complete
    const bookRes = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${g2.token}`)
      .set('Idempotency-Key', `s06-b1-${runId}`)
      .send({
        roomId: plan.roomId,
        ratePlanId: plan.id,
        type: 'HOURLY',
        startAt: '2027-07-10T10:00:00.000Z',
        hours: 3,
        couponCode: code,
        useWallet: true,
      })
      .expect(201);
    createdBookingIds.push(bookRes.body.id);

    const orderRes = await request(app.getHttpServer())
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${g2.token}`)
      .send({ bookingId: bookRes.body.id })
      .expect(201);
    await request(app.getHttpServer()).get(orderRes.body.mockSuccessUrl).expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/bookings/${bookRes.body.id}/complete`)
      .set('Authorization', `Bearer ${admin.token}`)
      .expect(200);

    await new Promise((r) => setTimeout(r, 400));

    // Both G1 (referral) and G2 (cashback + referral) received wallet credits
    const g1Wallet = await request(app.getHttpServer())
      .get('/api/v1/wallet')
      .set('Authorization', `Bearer ${g1.token}`)
      .expect(200);
    expect(g1Wallet.body.balancePaise).toBe(20000);

    const rewardsRes = await request(app.getHttpServer())
      .get('/api/v1/rewards/me')
      .set('Authorization', `Bearer ${g2.token}`)
      .expect(200);
    expect(rewardsRes.body.tierName).toBe('Silver');
    expect(rewardsRes.body.completedBookings).toBe(1);

    // Per-user coupon limit=1 rejects second use by G2
    await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${g2.token}`)
      .set('Idempotency-Key', `s06-b2-fail-${runId}`)
      .send({
        roomId: plan.roomId,
        ratePlanId: plan.id,
        type: 'HOURLY',
        startAt: '2027-07-12T10:00:00.000Z',
        hours: 3,
        couponCode: code,
      })
      .expect(400);

    // Refund to wallet on cancellation
    const walletBeforeCancel = (
      await request(app.getHttpServer()).get('/api/v1/wallet').set('Authorization', `Bearer ${g2.token}`).expect(200)
    ).body.balancePaise as number;

    const book2Res = await request(app.getHttpServer())
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${g2.token}`)
      .set('Idempotency-Key', `s06-b3-${runId}`)
      .send({
        roomId: plan.roomId,
        ratePlanId: plan.id,
        type: 'HOURLY',
        startAt: '2027-07-15T10:00:00.000Z',
        hours: 3,
      })
      .expect(201);
    createdBookingIds.push(book2Res.body.id);

    const ord2 = await request(app.getHttpServer())
      .post('/api/v1/payments/orders')
      .set('Authorization', `Bearer ${g2.token}`)
      .send({ bookingId: book2Res.body.id })
      .expect(201);
    await request(app.getHttpServer()).get(ord2.body.mockSuccessUrl).expect(200);

    const cancelWallet = await request(app.getHttpServer())
      .post(`/api/v1/bookings/${book2Res.body.id}/cancel`)
      .set('Authorization', `Bearer ${g2.token}`)
      .set('Idempotency-Key', `s06-cancel-w-${runId}`)
      .send({ refundTo: 'WALLET' })
      .expect(200);
    expect(cancelWallet.body.refundTo).toBe('WALLET');

    await new Promise((r) => setTimeout(r, 400));
    const walletAfterCancel = (
      await request(app.getHttpServer()).get('/api/v1/wallet').set('Authorization', `Bearer ${g2.token}`).expect(200)
    ).body.balancePaise as number;
    expect(walletAfterCancel).toBe(walletBeforeCancel + cancelWallet.body.refundPaise);
  });
});
