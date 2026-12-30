import { jest } from '@jest/globals';
import dotenv from 'dotenv';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { ServiceUnavailableException, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  getMinPasswordLengthForRole,
  getPasswordPolicyHint,
  PASSWORD_POLICY,
  UserRole,
} from '@letgethome/types';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { isReservedTestRecipient, MAILER_PROVIDER, resolveActiveMailerKind, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { hashPassword, validatePasswordPolicy } from '../src/modules/auth/password-policy.js';
import { ResendMailerProvider } from '../src/modules/auth/resend-mailer.service.js';
import { SmtpMailerProvider } from '../src/modules/auth/smtp-mailer.service.js';
import { LocalStorageProvider } from '../src/modules/files/local-storage.service.js';
import { NotificationsService } from '../src/modules/notifications/notifications.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

describe('auth-fixes: admin OTP controls, single password policy, role-conflict OTP preservation, mail safety, admin:create, storage errors', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentMails: Array<{ to: string; code?: string }> = [];
  const runId = Date.now();
  const fakeAdminEmail = `afx-admin-${runId}@internal.local`;
  const otpOverrideEmail = `afx-inbox-${runId}@letgethome.com`;
  const ownerEmail = `afx-owner-${runId}@letgethome.com`;
  const guestEmail = `afx-guest-${runId}@letgethome.com`;
  const cliTargetEmail = `afx-cli-${runId}@letgethome.com`;
  const allEmails = [fakeAdminEmail, otpOverrideEmail, ownerEmail, guestEmail, cliTargetEmail];

  const adminPw = 'AdminPass2026!';
  const ownerPw = 'Owner888'; // exactly 8 chars with letter + number

  const mockMailer: MailerProvider = {
    async sendOtp(email, code) {
      sentMails.push({ to: email, code });
    },
    async sendGiftCard() {},
    async sendEmail(to) {
      sentMails.push({ to });
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    await prisma.client.user.createMany({
      data: [
        {
          email: fakeAdminEmail,
          name: 'Madeup Mailbox Admin',
          role: 'ADMIN',
          passwordHash: await hashPassword(adminPw),
          mustChangePassword: true,
          emailVerifiedAt: new Date(),
          referralCode: `AFXADM${String(runId).slice(-4)}`,
        },
        {
          email: ownerEmail,
          name: 'Tab Policy Owner',
          role: 'OWNER',
          passwordHash: await hashPassword(ownerPw),
          emailVerifiedAt: new Date(),
          referralCode: `AFXOWN${String(runId).slice(-4)}`,
        },
        {
          email: cliTargetEmail,
          name: 'CLI Guest',
          role: 'GUEST',
          passwordHash: await hashPassword('Guest888'),
          emailVerifiedAt: new Date(),
          referralCode: `AFXCLI${String(runId).slice(-4)}`,
        },
      ],
    });
  });

  afterAll(async () => {
    const users = await prisma.client.user.findMany({ where: { email: { in: allEmails } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.client.auditLog.deleteMany({
      where: { OR: [{ actorId: { in: ids } }, { entityId: { in: [...ids, ...allEmails] } }] },
    });
    await prisma.client.refreshToken.deleteMany({ where: { userId: { in: ids } } });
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
    await prisma.client.ownerProfile.deleteMany({ where: { userId: { in: ids } } });
    await prisma.client.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  it('delivers admin OTP to ADMIN_OTP_EMAIL and supports ADMIN_REQUIRE_OTP=false with system-status visibility', async () => {
    const origOtpEmail = process.env.ADMIN_OTP_EMAIL;
    const origReqOtp = process.env.ADMIN_REQUIRE_OTP;
    try {
      process.env.ADMIN_OTP_EMAIL = otpOverrideEmail;
      process.env.ADMIN_REQUIRE_OTP = 'true';
      sentMails.length = 0;

      const startOtp = await request(app.getHttpServer())
        .post('/api/v1/auth/admin/login/start')
        .send({ email: fakeAdminEmail, password: adminPw })
        .expect(200);
      expect(startOtp.body.requiresOtp).toBe(true);
      expect(startOtp.body.challengeToken).toBeTruthy();

      const delivered = sentMails.find((m) => m.code);
      expect(delivered?.to).toBe(otpOverrideEmail);

      const verifyRes = await request(app.getHttpServer())
        .post('/api/v1/auth/admin/login/verify')
        .send({ challengeToken: startOtp.body.challengeToken, code: delivered!.code! })
        .expect(200);
      expect(verifyRes.body.user.email).toBe(fakeAdminEmail);
      expect(verifyRes.body.user.mustChangePassword).toBe(true);

      // Disable OTP requirement -> password-only sign in + system-status shows adminRequireOtp=false
      process.env.ADMIN_REQUIRE_OTP = 'false';
      const directRes = await request(app.getHttpServer())
        .post('/api/v1/auth/admin/login/start')
        .send({ email: fakeAdminEmail, password: adminPw })
        .expect(200);
      expect(directRes.body.requiresOtp).toBe(false);
      expect(directRes.body.auth.accessToken).toBeTruthy();
      expect(directRes.headers['set-cookie']?.join(';')).toContain('refresh_token=');

      const sysRes = await request(app.getHttpServer())
        .get('/api/v1/admin/system-status')
        .set('Authorization', `Bearer ${directRes.body.auth.accessToken as string}`)
        .expect(200);
      expect(sysRes.body.adminRequireOtp).toBe(false);
      expect(sysRes.body.adminOtpEmailConfigured).toBe(true);
    } finally {
      if (origOtpEmail === undefined) delete process.env.ADMIN_OTP_EMAIL;
      else process.env.ADMIN_OTP_EMAIL = origOtpEmail;
      if (origReqOtp === undefined) delete process.env.ADMIN_REQUIRE_OTP;
      else process.env.ADMIN_REQUIRE_OTP = origReqOtp;
    }
  });

  it('enforces shared password policy (8 user/owner, 10 admin) matching hints and portal-tab role', async () => {
    expect(PASSWORD_POLICY.GUEST_MIN_LENGTH).toBe(8);
    expect(PASSWORD_POLICY.OWNER_MIN_LENGTH).toBe(8);
    expect(PASSWORD_POLICY.ADMIN_MIN_LENGTH).toBe(10);

    for (const role of [UserRole.GUEST, UserRole.OWNER, UserRole.ADMIN]) {
      const min = getMinPasswordLengthForRole(role);
      expect(getPasswordPolicyHint(role)).toContain(`At least ${min} characters`);
      const tooShort = `${'A'.repeat(min - 2)}1`;
      expect(() => validatePasswordPolicy(tooShort, { role })).toThrow();
      const exactMin = `${'Ab'.repeat(Math.ceil((min - 1) / 2))}`.slice(0, min - 1) + '7';
      expect(() => validatePasswordPolicy(exactMin, { role })).not.toThrow();
    }

    // Signup accepts 8-char password for Guest
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ name: 'Eight Char Guest', email: guestEmail, password: 'UserPass8', confirmPassword: 'UserPass8', role: 'GUEST' })
      .expect(200);
  });

  it('preserves OTP without marking it used when a role conflict occurs across signin and reset', async () => {
    await prisma.client.otpCode.deleteMany({ where: { email: ownerEmail } });
    sentMails.length = 0;

    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: ownerEmail }).expect(200);
    const loginOtp = sentMails.find((m) => m.to === ownerEmail && m.code)?.code;
    expect(loginOtp).toMatch(/^\d{6}$/);

    // Wrong tab (GUEST) returns 409 and MUST NOT mark OTP consumed
    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: ownerEmail, code: loginOtp, role: 'GUEST', portalRole: 'GUEST' })
      .expect(409);

    const unconsumed = await prisma.client.otpCode.findFirst({ where: { email: ownerEmail, consumedAt: null } });
    expect(unconsumed).not.toBeNull();

    // Retrying with the SAME OTP on OWNER tab succeeds
    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: ownerEmail, code: loginOtp, role: 'OWNER', portalRole: 'OWNER' })
      .expect(200);

    // Reset OTP conflict check
    await prisma.client.otpCode.deleteMany({ where: { email: ownerEmail } });
    sentMails.length = 0;
    await request(app.getHttpServer()).post('/api/v1/auth/password/forgot').send({ email: ownerEmail, portalRole: 'OWNER' }).expect(200);
    const resetOtp = sentMails.find((m) => m.to === ownerEmail && m.code)?.code;
    expect(resetOtp).toMatch(/^\d{6}$/);

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ email: ownerEmail, code: resetOtp, password: 'NewUser88', confirmPassword: 'NewUser88', portalRole: 'GUEST' })
      .expect(409);

    const resetRowStillOpen = await prisma.client.otpCode.findFirst({ where: { email: ownerEmail, consumedAt: null } });
    expect(resetRowStillOpen).not.toBeNull();

    await request(app.getHttpServer())
      .post('/api/v1/auth/password/reset')
      .send({ email: ownerEmail, code: resetOtp, password: 'NewOwner8', confirmPassword: 'NewOwner8', portalRole: 'OWNER' })
      .expect(200);
  });

  it('enforces mail safety (MAIL_PROVIDER, NODE_ENV=test->console, reserved domains skipped, blank ADMIN_ALERT_EMAIL skipped)', async () => {
    const origEnv = process.env.NODE_ENV;
    const origMail = process.env.MAIL_PROVIDER;
    const origResend = process.env.RESEND_API_KEY;
    const origAlert = process.env.ADMIN_ALERT_EMAIL;
    try {
      process.env.MAIL_PROVIDER = 'resend';
      process.env.RESEND_API_KEY = 're_dummy';
      expect(resolveActiveMailerKind()).toBe('console'); // NODE_ENV=test always console

      process.env.NODE_ENV = 'development';
      process.env.MAIL_PROVIDER = 'console';
      expect(resolveActiveMailerKind()).toBe('console');
      process.env.MAIL_PROVIDER = 'smtp';
      expect(resolveActiveMailerKind()).toBe('smtp');

      for (const bad of ['u@example.com', 'u@example.org', 'u@mail.test', 'u@foo.invalid', 'u@localhost']) {
        expect(isReservedTestRecipient(bad)).toBe(true);
      }

      let fetchCalls = 0;
      const resend = new ResendMailerProvider({
        apiKey: 're_dummy',
        fetchImpl: (async () => {
          fetchCalls += 1;
          return new Response('{}', { status: 200 });
        }) as typeof fetch,
      });
      await resend.sendEmail('person@example.com', 'Test', '<p>Hi</p>', 'Hi');
      await resend.sendEmail('person@demo.test', 'Test', '<p>Hi</p>', 'Hi');
      expect(fetchCalls).toBe(0);

      const smtp = new SmtpMailerProvider();
      let smtpSent = 0;
      (smtp as unknown as { transporter: { sendMail: () => Promise<void> } }).transporter = {
        sendMail: async () => { smtpSent += 1; },
      };
      await smtp.sendEmail('person@example.org', 'Test', '<p>Hi</p>', 'Hi');
      expect(smtpSent).toBe(0);

      delete process.env.ADMIN_ALERT_EMAIL;
      const notifSvc = app.get(NotificationsService);
      expect(notifSvc.getAdminAlertEmail()).toBeNull();
      expect(await notifSvc.enqueueAdminAlert('CALLBACK_RECEIVED_ADMIN', { name: 'A' })).toBeNull();
    } finally {
      process.env.NODE_ENV = origEnv;
      if (origMail === undefined) delete process.env.MAIL_PROVIDER;
      else process.env.MAIL_PROVIDER = origMail;
      if (origResend === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = origResend;
      if (origAlert === undefined) delete process.env.ADMIN_ALERT_EMAIL;
      else process.env.ADMIN_ALERT_EMAIL = origAlert;
    }
  });

  it('refuses promoting GUEST/OWNER without --force in admin:create and converts EROFS into friendly 503 storage error', async () => {
    const cliScript = path.join(repoRoot, 'apps/backend/dist/scripts/create-admin.js');
    const resNoForce = spawnSync(process.execPath, [cliScript], {
      cwd: path.join(repoRoot, 'apps/backend'),
      env: { ...process.env, ADMIN_EMAIL: cliTargetEmail, ADMIN_INITIAL_PASSWORD: adminPw },
      encoding: 'utf8',
    });
    expect(resNoForce.status).not.toBe(0);
    expect(resNoForce.stdout).toContain('Loaded environment from:');
    expect(`${resNoForce.stdout}${resNoForce.stderr}`).not.toContain(adminPw);
    const unchanged = await prisma.client.user.findUnique({ where: { email: cliTargetEmail } });
    expect(unchanged?.role).toBe('GUEST');

    const resForce = spawnSync(process.execPath, [cliScript, '--force'], {
      cwd: path.join(repoRoot, 'apps/backend'),
      env: { ...process.env, ADMIN_EMAIL: cliTargetEmail, ADMIN_INITIAL_PASSWORD: adminPw },
      encoding: 'utf8',
    });
    expect(resForce.status).toBe(0);
    const promoted = await prisma.client.user.findUnique({ where: { email: cliTargetEmail } });
    expect(promoted?.role).toBe('ADMIN');

    const storage = new LocalStorageProvider();
    const fsOps = (storage as unknown as { fsOps: { mkdir: (...args: unknown[]) => Promise<unknown> } }).fsOps;
    const mkdirMock = jest.fn(async () => {
      throw Object.assign(new Error('EROFS'), { code: 'EROFS' });
    });
    const origMkdir = fsOps.mkdir;
    fsOps.mkdir = mkdirMock;
    try {
      await expect(
        storage.upload({
          buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          mimeType: 'image/png',
          originalName: 'id.png',
          folder: 'docs',
        }),
      ).rejects.toThrow(ServiceUnavailableException);
    } finally {
      fsOps.mkdir = origMkdir;
    }
  });
});
