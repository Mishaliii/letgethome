import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { ServiceUnavailableException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { AuthModule } from '../src/modules/auth/auth.module.js';
import { ConsoleMailerProvider } from '../src/modules/auth/console-mailer.service.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { SmtpMailerProvider } from '../src/modules/auth/smtp-mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('AuthModule v2 (Password, Cooldown, Lockout, No-Enumeration, Security)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  let failNextMail = false;
  const runId = Date.now();
  const signupEmail = `v2-signup-${runId}@letgethome.com`;
  const ownerEmail = `v2-owner-${runId}@letgethome.com`;
  const otpOnlyEmail = `v2-otponly-${runId}@letgethome.com`;
  const cooldownEmail = `v2-cool-${runId}@letgethome.com`;
  const failEmail = `v2-fail-${runId}@letgethome.com`;
  const unknownEmail = `v2-unknown-${runId}@letgethome.com`;
  const allEmails = [signupEmail, ownerEmail, otpOnlyEmail, cooldownEmail, failEmail, unknownEmail];

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      if (failNextMail) {
        failNextMail = false;
        throw new ServiceUnavailableException('SMTP connection failed');
      }
      sentOtps.set(email, code);
    },
    async sendGiftCard() {},
    async sendEmail() {},
  };

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-auth-v2';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.client.otpCode.deleteMany({ where: { requestIp: { in: ['::ffff:127.0.0.1', '127.0.0.1', '::1'] } } });
    await prisma.client.loginAttempt.deleteMany({ where: { scopeKey: { in: ['ip:::ffff:127.0.0.1', 'ip:127.0.0.1', 'ip:::1'] } } });
  });

  afterAll(async () => {
    const users = await prisma.client.user.findMany({ where: { email: { in: allEmails } }, select: { id: true } });
    const userIds = users.map((u) => u.id);
    await prisma.client.auditLog.deleteMany({ where: { OR: [{ actorId: { in: userIds } }, { entityId: { in: [...userIds, ...allEmails] } }] } });
    await prisma.client.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.client.loginAttempt.deleteMany({
      where: {
        OR: [
          { scopeKey: { in: allEmails.map((e) => `email:${e}`) } },
          { scopeKey: { in: ['ip:::ffff:127.0.0.1', 'ip:127.0.0.1', 'ip:::1'] } },
        ],
      },
    });
    await prisma.client.pendingSignup.deleteMany({ where: { email: { in: allEmails } } });
    await prisma.client.otpCode.deleteMany({ where: { email: { in: allEmails } } });
    await prisma.client.ownerProfile.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.client.user.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
  });

  it('selects ConsoleMailerProvider without SMTP_HOST and SmtpMailerProvider when SMTP_HOST is set', async () => {
    const origHost = process.env.SMTP_HOST;
    const origResend = process.env.RESEND_API_KEY;
    const origEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'development';
      delete process.env.RESEND_API_KEY;
      delete process.env.SMTP_HOST;
      const m1 = await Test.createTestingModule({ imports: [AuthModule, AppModule] }).compile();
      expect(m1.get(MAILER_PROVIDER)).toBeInstanceOf(ConsoleMailerProvider);
      await m1.close();

      process.env.SMTP_HOST = 'smtp.example.com';
      const m2 = await Test.createTestingModule({ imports: [AuthModule, AppModule] }).compile();
      expect(m2.get(MAILER_PROVIDER)).toBeInstanceOf(SmtpMailerProvider);
      await m2.close();
    } finally {
      process.env.NODE_ENV = origEnv;
      if (origResend === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = origResend;
      if (origHost === undefined) delete process.env.SMTP_HOST;
      else process.env.SMTP_HOST = origHost;
    }
  });

  it('enforces 60s resend cooldown via Postgres and rolls back OTP on mailer failure', async () => {
    failNextMail = true;
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: failEmail }).expect(503);
    expect(await prisma.client.otpCode.count({ where: { email: failEmail } })).toBe(0);

    const first = await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: cooldownEmail }).expect(200);
    expect(first.body.retryAfterSeconds).toBe(60);

    const status = await request(app.getHttpServer()).get(`/api/v1/auth/otp/status?email=${encodeURIComponent(cooldownEmail)}`).expect(200);
    expect(status.body.retryAfterSeconds).toBeGreaterThan(0);

    const blocked = await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: cooldownEmail }).expect(429);
    expect(blocked.body.retryAfterSeconds).toBeGreaterThan(0);

    await prisma.client.otpCode.updateMany({ where: { email: cooldownEmail }, data: { createdAt: new Date(Date.now() - 61_000) } });
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: cooldownEmail }).expect(200);
  });

  it('validates password policy, hashes with argon2id, prevents signup/login enumeration, and verifies signup OTP', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ name: 'Rohan Guest', email: signupEmail, password: 'password123', confirmPassword: 'password123' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ name: 'Owner Person', email: ownerEmail, password: 'Short12345', confirmPassword: 'Short12345', role: 'OWNER' })
      .expect(400);

    const signupRes = await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ name: 'Rohan Guest', email: signupEmail, password: 'KochiStay2026!', confirmPassword: 'KochiStay2026!' })
      .expect(200);
    expect(signupRes.body.retryAfterSeconds).toBe(60);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: signupEmail, code: sentOtps.get(signupEmail)! })
      .expect(200);
    expect(verifyRes.body.user.hasPassword).toBe(true);
    expect(verifyRes.body.user.needsPasswordSetup).toBe(false);

    const dbUser = await prisma.client.user.findUniqueOrThrow({ where: { email: signupEmail } });
    expect(dbUser.passwordHash?.startsWith('$argon2id$')).toBe(true);

    // Re-signup with existing email returns 200 without overwriting password or revealing existence
    await prisma.client.otpCode.updateMany({ where: { email: signupEmail }, data: { createdAt: new Date(Date.now() - 65_000) } });
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ name: 'Other', email: signupEmail, password: 'NewPassword99!', confirmPassword: 'NewPassword99!' })
      .expect(200);

    // Identical error for unknown email vs wrong password
    const errUnknown = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: unknownEmail, password: 'SomePassword99!' })
      .expect(401);
    const errWrong = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: signupEmail, password: 'WrongPassword99!' })
      .expect(401);
    expect(errUnknown.body.message).toBe(errWrong.body.message);
  });

  it('locks account after 5 failed passwords and revokes all refresh tokens on password reset & change', async () => {
    const loginGood = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: signupEmail, password: 'KochiStay2026!' })
      .expect(200);
    const refreshCookie = (loginGood.headers['set-cookie'] as unknown as string[])[0].split(';')[0];

    // 5 failed attempts after good login triggers 15-minute lockout
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: signupEmail, password: 'BadPassword99!' })
        .expect(401);
    }
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: signupEmail, password: 'KochiStay2026!' })
      .expect(429);

    // Forgot + reset password clears lockout & revokes refresh tokens
    await prisma.client.otpCode.updateMany({ where: { email: signupEmail }, data: { createdAt: new Date(Date.now() - 65_000) } });
    await request(app.getHttpServer()).post('/api/v1/auth/password/forgot').send({ email: signupEmail }).expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({
        email: signupEmail,
        code: sentOtps.get(signupEmail)!,
        password: 'UpdatedStay2026!',
        confirmPassword: 'UpdatedStay2026!',
      })
      .expect(200);

    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', [refreshCookie]).expect(401);

    const loginAfterReset = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: signupEmail, password: 'UpdatedStay2026!' })
      .expect(200);
    const nextCookie = (loginAfterReset.headers['set-cookie'] as unknown as string[])[0].split(';')[0];

    // Change password revokes all refresh tokens
    await request(app.getHttpServer())
      .post('/api/v1/auth/password/change')
      .set('Authorization', `Bearer ${loginAfterReset.body.accessToken}`)
      .send({
        currentPassword: 'UpdatedStay2026!',
        password: 'ChangedStay2026!',
        confirmPassword: 'ChangedStay2026!',
      })
      .expect(200);
    await request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', [nextCookie]).expect(401);
  });

  it('sets helmet headers, blocks cross-origin CSRF on refresh, and prompts OTP-only users to set a password', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'https://evil.example.com')
      .expect(403);

    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: otpOnlyEmail }).expect(200);
    const otpLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: otpOnlyEmail, code: sentOtps.get(otpOnlyEmail)!, name: 'OTP Guest' })
      .expect(200);
    expect(otpLogin.body.user.needsPasswordSetup).toBe(true);

    const setRes = await request(app.getHttpServer())
      .post('/api/v1/auth/password/set')
      .set('Authorization', `Bearer ${otpLogin.body.accessToken}`)
      .send({ password: 'FirstPassword99!', confirmPassword: 'FirstPassword99!' })
      .expect(200);
    expect(setRes.body.user.hasPassword).toBe(true);
    expect(setRes.body.user.needsPasswordSetup).toBe(false);
  });
});
