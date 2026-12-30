import dotenv from 'dotenv';
import crypto from 'node:crypto';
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
import { hashPassword } from '../src/modules/auth/password-policy.js';
import { ResendMailerProvider } from '../src/modules/auth/resend-mailer.service.js';
import { SmtpMailerProvider } from '../src/modules/auth/smtp-mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Mail Resend Provider & Admin Two-Step Login', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  let failNextMail = false;
  const runId = Date.now();
  const adminEmail = `mra-admin-${runId}@letgethome.com`;
  const guestEmail = `mra-guest-${runId}@letgethome.com`;
  const unknownEmail = `mra-unknown-${runId}@letgethome.com`;
  const failOtpEmail = `mra-fail-${runId}@letgethome.com`;
  const allEmails = [adminEmail, guestEmail, unknownEmail, failOtpEmail];

  const adminInitPw = 'AdminInitial2026!';
  const adminNewPw = 'AdminRotated2026!';
  const guestPw = 'GuestPass2026!';

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      if (failNextMail) {
        failNextMail = false;
        throw new ServiceUnavailableException('Resend HTTP 500');
      }
      sentOtps.set(email, code);
    },
    async sendGiftCard() {},
    async sendEmail() {},
  };

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-mra';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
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
    await prisma.client.loginAttempt.deleteMany({
      where: { scopeKey: { in: ['ip:::ffff:127.0.0.1', 'ip:127.0.0.1', 'ip:::1'] } },
    });

    await prisma.client.user.createMany({
      data: [
        {
          email: adminEmail,
          name: 'Test Admin',
          role: 'ADMIN',
          passwordHash: await hashPassword(adminInitPw),
          mustChangePassword: true,
          emailVerifiedAt: new Date(),
          referralCode: `AD${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        },
        {
          email: guestEmail,
          name: 'Test Guest',
          role: 'GUEST',
          passwordHash: await hashPassword(guestPw),
          emailVerifiedAt: new Date(),
          referralCode: `GU${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        },
      ],
    });
  });

  afterAll(async () => {
    const users = await prisma.client.user.findMany({ where: { email: { in: allEmails } }, select: { id: true } });
    const userIds = users.map((u) => u.id);
    await prisma.client.auditLog.deleteMany({
      where: { OR: [{ actorId: { in: userIds } }, { entityId: { in: [...userIds, ...allEmails] } }] },
    });
    await prisma.client.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.client.loginAttempt.deleteMany({
      where: {
        OR: [
          { scopeKey: { in: allEmails.map((e) => `email:${e}`) } },
          { scopeKey: { in: ['ip:::ffff:127.0.0.1', 'ip:127.0.0.1', 'ip:::1'] } },
        ],
      },
    });
    await prisma.client.otpCode.deleteMany({ where: { email: { in: allEmails } } });
    await prisma.client.user.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
  });

  it('ResendMailerProvider sends expected payload via fetch and throws 503 on failure', async () => {
    let calledUrl = '';
    let calledHeaders: Record<string, string> = {};
    let calledBody = '';

    const okMailer = new ResendMailerProvider({
      apiKey: 're_test_dummy_key',
      fromAddress: 'Let Get Home <no-reply@letgethome.com>',
      fetchImpl: (async (url, init) => {
        calledUrl = String(url);
        calledHeaders = (init?.headers ?? {}) as Record<string, string>;
        calledBody = String(init?.body ?? '');
        return new Response(JSON.stringify({ id: 'email_123' }), { status: 200 });
      }) as typeof fetch,
    });

    await okMailer.sendOtp('guest@letgethome.com', '482913', 10);
    expect(calledUrl).toBe('https://api.resend.com/emails');
    expect(calledHeaders.Authorization).toBe('Bearer re_test_dummy_key');
    const parsed = JSON.parse(calledBody) as { from: string; to: string[]; subject: string; html: string; text: string };
    expect(parsed.to).toEqual(['guest@letgethome.com']);
    expect(parsed.text).toContain('482913');
    expect(parsed.text).toContain('10 minutes');
    expect(parsed.text.toLowerCase()).toContain('ignore');
    expect(parsed.html).toContain('Let Get Home');

    const failMailer = new ResendMailerProvider({
      apiKey: 're_test_dummy_key',
      fromAddress: 'Let Get Home <no-reply@letgethome.com>',
      fetchImpl: (async () => new Response('Bad gateway', { status: 502 })) as typeof fetch,
    });
    await expect(failMailer.sendOtp('guest@letgethome.com', '482913', 10)).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('selects mailer priority Resend -> SMTP -> Console', async () => {
    const origResend = process.env.RESEND_API_KEY;
    const origSmtp = process.env.SMTP_HOST;
    const origEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'development';
      delete process.env.RESEND_API_KEY;
      delete process.env.SMTP_HOST;
      const mConsole = await Test.createTestingModule({ imports: [AuthModule, AppModule] }).compile();
      expect(mConsole.get(MAILER_PROVIDER)).toBeInstanceOf(ConsoleMailerProvider);
      await mConsole.close();

      process.env.SMTP_HOST = 'smtp.example.com';
      const mSmtp = await Test.createTestingModule({ imports: [AuthModule, AppModule] }).compile();
      expect(mSmtp.get(MAILER_PROVIDER)).toBeInstanceOf(SmtpMailerProvider);
      await mSmtp.close();

      process.env.RESEND_API_KEY = 're_test_priority';
      const mResend = await Test.createTestingModule({ imports: [AuthModule, AppModule] }).compile();
      expect(mResend.get(MAILER_PROVIDER)).toBeInstanceOf(ResendMailerProvider);
      await mResend.close();
    } finally {
      process.env.NODE_ENV = origEnv;
      if (origResend === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = origResend;
      if (origSmtp === undefined) delete process.env.SMTP_HOST;
      else process.env.SMTP_HOST = origSmtp;
    }
  });

  it('deletes pending OTP row and returns 503 when mailer fails', async () => {
    failNextMail = true;
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: failOtpEmail }).expect(503);
    const left = await prisma.client.otpCode.count({ where: { email: failOtpEmail } });
    expect(left).toBe(0);
  });

  it('rejects creating an ADMIN from any public signup or OTP route', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        name: 'Fake Admin',
        email: `evil-admin-${runId}@letgethome.com`,
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
        role: 'ADMIN',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: `evil-admin-${runId}@letgethome.com`, code: '123456', role: 'ADMIN' })
      .expect(400);
  });

  it('rejects non-admin and wrong password with the same generic 401 and completes admin 2FA + mustChangePassword', async () => {
    const guestRes = await request(app.getHttpServer())
      .post('/api/v1/auth/admin/login/start')
      .send({ email: guestEmail, password: guestPw })
      .expect(401);
    expect(guestRes.body.message).toBe('Invalid email or password');

    const unknownRes = await request(app.getHttpServer())
      .post('/api/v1/auth/admin/login/start')
      .send({ email: unknownEmail, password: guestPw })
      .expect(401);
    expect(unknownRes.body.message).toBe('Invalid email or password');

    const wrongPwRes = await request(app.getHttpServer())
      .post('/api/v1/auth/admin/login/start')
      .send({ email: adminEmail, password: 'WrongPassword123!' })
      .expect(401);
    expect(wrongPwRes.body.message).toBe('Invalid email or password');

    const startRes = await request(app.getHttpServer())
      .post('/api/v1/auth/admin/login/start')
      .send({ email: adminEmail, password: adminInitPw })
      .expect(200);

    expect(startRes.body.challengeToken).toBeTruthy();
    expect(startRes.body.accessToken).toBeUndefined();
    expect(startRes.headers['set-cookie']).toBeUndefined();

    // Cooldown prevents immediate resend
    await request(app.getHttpServer())
      .post('/api/v1/auth/admin/login/resend')
      .send({ challengeToken: startRes.body.challengeToken })
      .expect(429);

    // Wrong OTP fails and audits
    await request(app.getHttpServer())
      .post('/api/v1/auth/admin/login/verify')
      .send({ challengeToken: startRes.body.challengeToken, code: '000000' })
      .expect(401);

    const code = sentOtps.get(adminEmail);
    expect(code).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/auth/admin/login/verify')
      .send({ challengeToken: startRes.body.challengeToken, code })
      .expect(200);

    expect(verifyRes.body.accessToken).toBeTruthy();
    expect(verifyRes.body.user.role).toBe('ADMIN');
    expect(verifyRes.body.user.mustChangePassword).toBe(true);
    expect(verifyRes.headers['set-cookie']?.join(';')).toContain('refresh_token=');

    const auditCount = await prisma.client.auditLog.count({
      where: { entityId: (verifyRes.body.user as { id: string }).id, action: 'AUTH_ADMIN_LOGIN' },
    });
    expect(auditCount).toBeGreaterThanOrEqual(3);

    // Admin password minimum 12 chars enforced on changePassword
    await request(app.getHttpServer())
      .post('/api/v1/auth/password/change')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken as string}`)
      .send({ currentPassword: adminInitPw, password: 'Short123!', confirmPassword: 'Short123!' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/change')
      .set('Authorization', `Bearer ${verifyRes.body.accessToken as string}`)
      .send({ currentPassword: adminInitPw, password: adminNewPw, confirmPassword: adminNewPw })
      .expect(200);

    const updatedAdmin = await prisma.client.user.findUnique({ where: { email: adminEmail } });
    expect(updatedAdmin?.mustChangePassword).toBe(false);
  });
});
