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

describe('AuthModule (S02 OTP, Refresh Rotation, Role Guards)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  const testRunId = Date.now();
  const guestEmail = `guest-${testRunId}@letgethome.com`;
  const ownerEmail = `owner-${testRunId}@letgethome.com`;
  const abuseEmail = `abuse-${testRunId}@letgethome.com`;
  const rateEmail = `rate-${testRunId}@letgethome.com`;
  const ipEmails: string[] = [];

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      sentOtps.set(email, code);
    },
    async sendGiftCard() {},
    async sendEmail() {},
  };

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) {
      process.env.JWT_SECRET = 'test-jwt-secret-s02';
    }
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.client.otpCode.deleteMany({
      where: { requestIp: { in: ['::ffff:127.0.0.1', '127.0.0.1', '::1'] } },
    });
  });

  afterAll(async () => {
    const emails = [guestEmail, ownerEmail, abuseEmail, rateEmail, ...ipEmails];
    await prisma.client.otpCode.deleteMany({
      where: { OR: [{ email: { in: emails } }, { email: 'admin@letgethome.com' }] },
    });
    await prisma.client.ownerProfile.deleteMany({
      where: { user: { email: { in: emails } } },
    });
    await prisma.client.user.deleteMany({
      where: { email: { in: emails } },
    });
    await app.close();
  });

  it('logs in GUEST via OTP, sets httpOnly refresh cookie, rotates & detects reuse, and logs out', async () => {
    const reqRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ email: guestEmail })
      .expect(200);
    expect(reqRes.body.expiresInMinutes).toBe(10);
    const code = sentOtps.get(guestEmail)!;
    expect(code).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: guestEmail, code, name: 'Test Guest' })
      .expect(200);

    expect(verifyRes.body.accessToken).toBeTruthy();
    expect(verifyRes.body.user.role).toBe('GUEST');
    const cookies1 = verifyRes.headers['set-cookie'] as unknown as string[];
    expect(cookies1[0]).toContain('refresh_token=');
    expect(cookies1[0]).toContain('HttpOnly');
    const oldCookie = cookies1[0].split(';')[0];

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`)
      .expect(200)
      .expect((res) => {
        expect(res.body.email).toBe(guestEmail);
      });

    // Role boundaries for GUEST
    await request(app.getHttpServer())
      .get('/api/v1/auth/owner-check')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`)
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/auth/admin-check')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken}`)
      .expect(403);

    // Refresh rotates cookie
    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', [oldCookie])
      .expect(200);
    const cookies2 = refreshRes.headers['set-cookie'] as unknown as string[];
    const newCookie = cookies2[0].split(';')[0];
    expect(newCookie).not.toBe(oldCookie);

    // Reusing old cookie triggers reuse protection and revokes newCookie too
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', [oldCookie]).expect(401);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', [newCookie]).expect(401);

    await request(app.getHttpServer()).post('/api/v1/auth/logout').expect(200);
  });

  it('blocks PENDING owner until APPROVED and allows ADMIN only on admin routes', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: ownerEmail }).expect(200);
    const ownerVerify = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: ownerEmail, code: sentOtps.get(ownerEmail), role: 'OWNER', businessName: 'Kochi Villa Co' })
      .expect(200);

    expect(ownerVerify.body.user.role).toBe('OWNER');
    expect(ownerVerify.body.user.ownerStatus).toBe('PENDING');

    await request(app.getHttpServer())
      .get('/api/v1/auth/owner-check')
      .set('Authorization', `Bearer ${ownerVerify.body.accessToken}`)
      .expect(403);

    await prisma.client.ownerProfile.update({
      where: { userId: ownerVerify.body.user.id },
      data: { status: 'APPROVED' },
    });

    await request(app.getHttpServer())
      .get('/api/v1/auth/owner-check')
      .set('Authorization', `Bearer ${ownerVerify.body.accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/auth/admin-check')
      .set('Authorization', `Bearer ${ownerVerify.body.accessToken}`)
      .expect(403);

    // Seeded ADMIN check
    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/request')
      .send({ email: 'admin@letgethome.com' })
      .expect(200);
    const adminVerify = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: 'admin@letgethome.com', code: sentOtps.get('admin@letgethome.com') })
      .expect(200);
    expect(adminVerify.body.user.role).toBe('ADMIN');
    await request(app.getHttpServer())
      .get('/api/v1/auth/admin-check')
      .set('Authorization', `Bearer ${adminVerify.body.accessToken}`)
      .expect(200);
  });

  it('returns demoCode ONLY when DEMO_MODE=true and blocks mock payment in production', async () => {
    const origDemo = process.env.DEMO_MODE;
    const origEnv = process.env.NODE_ENV;
    const demoEmail = `demo-flag-${testRunId}@letgethome.com`;
    ipEmails.push(demoEmail);

    try {
      process.env.DEMO_MODE = 'false';
      const normalRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ email: demoEmail })
        .expect(200);
      expect(normalRes.body.demoCode).toBeUndefined();

      // Advance past 60s cooldown so second request tests DEMO_MODE
      await prisma.client.otpCode.updateMany({
        where: { email: demoEmail },
        data: { createdAt: new Date(Date.now() - 65_000) },
      });

      process.env.DEMO_MODE = 'true';
      process.env.NODE_ENV = 'development';
      const demoRes = await request(app.getHttpServer())
        .post('/api/v1/auth/otp/request')
        .send({ email: demoEmail })
        .expect(200);
      expect(demoRes.body.demoCode).toMatch(/^\d{6}$/);

      process.env.NODE_ENV = 'production';
      await request(app.getHttpServer()).get('/api/v1/payments/mock/success/fake-order').expect(400);
      await request(app.getHttpServer()).post('/api/v1/gift-cards/00000000-0000-0000-0000-000000000000/mock-activate').expect(400);
    } finally {
      process.env.DEMO_MODE = origDemo;
      process.env.NODE_ENV = origEnv;
      await prisma.client.otpCode.deleteMany({ where: { email: demoEmail } });
    }
  });

  it('enforces 5-attempt lockout, OTP expiry, and per-email / per-IP rate limits', async () => {
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: abuseEmail }).expect(200);
    const realCode = sentOtps.get(abuseEmail)!;
    const wrongCode = realCode === '000000' ? '111111' : '000000';

    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/otp/verify')
        .send({ email: abuseEmail, code: wrongCode })
        .expect(401);
    }
    // 6th attempt with real code must still be rejected
    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: abuseEmail, code: realCode })
      .expect(401);

    // Expired OTP
    await prisma.client.otpCode.updateMany({
      where: { email: abuseEmail },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: abuseEmail, code: realCode })
      .expect(401);

    // Per-email rate limit (max 3 in 10m -> 4th returns 429; space out >60s cooldown inside 10m window)
    for (let i = 0; i < 3; i++) {
      await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: rateEmail }).expect(200);
      if (i < 2) {
        await prisma.client.otpCode.updateMany({
          where: { email: rateEmail },
          data: { createdAt: new Date(Date.now() - (3 - i) * 65_000) },
        });
      }
    }
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: rateEmail }).expect(429);

    // Per-IP rate limit (max 10 in 10m; 6 already sent in this test -> 5th more triggers 429)
    let hitIpLimit = false;
    for (let i = 0; i < 10; i++) {
      const e = `ip-${i}-${testRunId}@letgethome.com`;
      ipEmails.push(e);
      const r = await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: e });
      if (r.status === 429) {
        hitIpLimit = true;
        break;
      }
    }
    expect(hitIpLimit).toBe(true);
  });
});
