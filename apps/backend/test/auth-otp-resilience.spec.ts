import { jest } from '@jest/globals';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { isValidEmail } from '@letgethome/types';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { LoginPasswordDto } from '../src/modules/auth/dto/auth.dto.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { ResendMailerProvider } from '../src/modules/auth/resend-mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('auth-otp-resilience: idempotency, older code verify after resend, email validation, mail allowlist & headers', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps: Array<{ email: string; code: string }> = [];
  const ts = Date.now();
  const otpUserEmail = `res-otp-${ts}@letgethome.com`;
  const signupEmail = `res-signup-${ts}@letgethome.com`;
  const forgotEmail = `res-forgot-${ts}@letgethome.com`;
  const allEmails = [otpUserEmail, signupEmail, forgotEmail];

  beforeAll(async () => {
    jest.setTimeout(30_000);
    const mockMailer: MailerProvider = {
      sendOtp: async (email, code) => {
        sentOtps.push({ email, code });
      },
      sendGiftCard: async () => {},
      sendEmail: async () => {},
    };
    const modRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = modRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
  }, 30_000);

  afterAll(async () => {
    if (prisma) {
      const users = await prisma.client.user.findMany({ where: { email: { in: allEmails } }, select: { id: true } });
      const userIds = users.map((u) => u.id);
      if (userIds.length > 0) {
        await prisma.client.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
        await prisma.client.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
        await prisma.client.user.deleteMany({ where: { id: { in: userIds } } });
      }
      await prisma.client.pendingSignup.deleteMany({ where: { email: { in: allEmails } } });
      await prisma.client.otpCode.deleteMany({ where: { email: { in: allEmails } } });
    }
    await app?.close();
  });

  it('accepts reserved demo.letgethome.test addresses in shared validator and DTO', async () => {
    for (const local of ['user1', 'user2', 'user3', 'owner1', 'owner2', 'owner3', 'admin1', 'admin2']) {
      const addr = `${local}@demo.letgethome.test`;
      expect(isValidEmail(addr)).toBe(true);
      const dto = plainToInstance(LoginPasswordDto, { email: addr, password: 'DemoPassword1' });
      const errs = await validate(dto);
      expect(errs.length).toBe(0);
    }
  });

  it('deduplicates concurrent/repeated Send requests with same clientRequestId and accepts older code after resend', async () => {
    const srv = app.getHttpServer();
    const reqId = `idem-${ts}-1`;

    // Two sends with the same clientRequestId must send only 1 email & create 1 row
    const [r1, r2] = await Promise.all([
      request(srv).post('/api/v1/auth/otp/request').send({ email: otpUserEmail, clientRequestId: reqId }),
      request(srv).post('/api/v1/auth/otp/request').send({ email: otpUserEmail, clientRequestId: reqId }),
    ]);
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.body.sentAt).toBeTruthy();

    const otpsForUser = sentOtps.filter((s) => s.email === otpUserEmail);
    expect(otpsForUser.length).toBe(1);
    const firstCode = otpsForUser[0].code;

    // Backdate first OTP row beyond 60s cooldown so resend creates a 2nd OTP
    await prisma.client.otpCode.updateMany({
      where: { email: otpUserEmail },
      data: { createdAt: new Date(Date.now() - 70_000) },
    });

    const resendRes = await request(srv)
      .post('/api/v1/auth/otp/request')
      .send({ email: otpUserEmail, clientRequestId: `idem-${ts}-2` })
      .expect(200);
    expect(resendRes.body.sentAt).toBeTruthy();

    const afterResend = sentOtps.filter((s) => s.email === otpUserEmail);
    expect(afterResend.length).toBe(2);
    const secondCode = afterResend[1].code;

    // User enters FIRST (older) email code after resending -> must succeed and consume active codes
    const verifyOld = await request(srv)
      .post('/api/v1/auth/otp/verify')
      .send({ email: otpUserEmail, code: firstCode })
      .expect(200);
    expect(verifyOld.body.accessToken).toBeTruthy();

    // Neither old nor new code can be replayed after verification
    await request(srv)
      .post('/api/v1/auth/otp/verify')
      .send({ email: otpUserEmail, code: secondCode })
      .expect(401);
  });

  it('enforces MAIL_DEV_ALLOWLIST in non-production and sets From, Reply-To, code in Subject, and image-free text+html', async () => {
    const origEnv = process.env.NODE_ENV;
    const origProvider = process.env.MAIL_PROVIDER;
    const origAllowlist = process.env.MAIL_DEV_ALLOWLIST;
    const origReplyTo = process.env.MAIL_REPLY_TO;
    const origSmtpUser = process.env.SMTP_USER;

    const dispatched: Array<{ from: string; reply_to: string; to: string[]; subject: string; html: string; text: string }> = [];
    const mailer = new ResendMailerProvider({
      apiKey: 're_test_key',
      fromAddress: 'support@letgethome.com',
      fetchImpl: (async (_url, init) => {
        dispatched.push(JSON.parse(String(init?.body ?? '{}')));
        return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 });
      }) as typeof fetch,
    });

    try {
      process.env.NODE_ENV = 'development';
      process.env.MAIL_PROVIDER = 'resend';
      process.env.MAIL_DEV_ALLOWLIST = 'qa-inbox@letgethome.com';
      process.env.MAIL_REPLY_TO = 'help@letgethome.com';

      // Not allowlisted -> skipped silently without dispatch
      await mailer.sendOtp('stranger@gmail.com', '654321', 10);
      expect(dispatched.length).toBe(0);

      // Allowlisted -> dispatched with anti-spam headers and code in subject
      await mailer.sendOtp('qa-inbox@letgethome.com', '654321', 10);
      expect(dispatched.length).toBe(1);
      expect(dispatched[0].from).toBe('Let Get Home <support@letgethome.com>');
      expect(dispatched[0].reply_to).toBe('help@letgethome.com');
      expect(dispatched[0].subject).toContain('654321');
      expect(dispatched[0].text).toContain('654321');
      expect(dispatched[0].html.toLowerCase()).not.toContain('<img');

      // Empty MAIL_DEV_ALLOWLIST falls back to SMTP_USER
      delete process.env.MAIL_DEV_ALLOWLIST;
      process.env.SMTP_USER = 'ops@letgethome.com';
      await mailer.sendOtp('qa-inbox@letgethome.com', '111222', 10);
      expect(dispatched.length).toBe(1);
      await mailer.sendOtp('ops@letgethome.com', '111222', 10);
      expect(dispatched.length).toBe(2);
    } finally {
      process.env.NODE_ENV = origEnv;
      process.env.MAIL_PROVIDER = origProvider;
      process.env.MAIL_DEV_ALLOWLIST = origAllowlist;
      process.env.MAIL_REPLY_TO = origReplyTo;
      process.env.SMTP_USER = origSmtpUser;
    }
  });
});
