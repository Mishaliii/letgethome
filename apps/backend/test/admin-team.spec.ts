import { jest } from '@jest/globals';
import dotenv from 'dotenv';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { hashPassword } from '../src/modules/auth/password-policy.js';
import { signUserAccessToken } from '../src/modules/auth/auth-token.util.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
dotenv.config({ path: path.join(repoRoot, '.env') });

describe('admin-team: admin creation, self/last guards, email change OTP, and unlock sign-in', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentMails: Array<{ to: string; code?: string }> = [];
  const ts = Date.now();
  const mainAdminEmail = `at-admin-${ts}@letgethome.com`;
  const secondAdminEmail = `at-admin2-${ts}@letgethome.com`;
  const changedAdminEmail = `at-admin-new-${ts}@letgethome.com`;
  const guestEmail = `at-guest-${ts}@letgethome.com`;
  const adminPw = 'AdminTeam2026!';
  const userPw = 'GuestPass2026!';
  const allEmails = [mainAdminEmail, secondAdminEmail, changedAdminEmail, guestEmail];

  let mainAdminId = '';
  let mainAdminToken = '';
  let secondAdminId = '';
  let guestUserId = '';
  let originalOtpFlag: string | undefined;

  beforeAll(async () => {
    jest.setTimeout(30_000);
    originalOtpFlag = process.env.ADMIN_REQUIRE_OTP;
    process.env.ADMIN_REQUIRE_OTP = 'false';

    const mockMailer: MailerProvider = {
      sendOtp: async (to, code) => {
        sentMails.push({ to, code });
      },
      sendTemplateEmail: async (to) => {
        sentMails.push({ to });
      },
    };
    const modRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = modRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const [adminHash, userHash] = await Promise.all([hashPassword(adminPw), hashPassword(userPw)]);
    const mainAdmin = await prisma.client.user.create({
      data: {
        email: mainAdminEmail,
        name: 'Primary Admin',
        role: 'ADMIN',
        isActive: true,
        passwordHash: adminHash,
        mustChangePassword: false,
        emailVerifiedAt: new Date(),
        referralCode: `ATA${String(ts).slice(-5)}`,
      },
    });
    mainAdminId = mainAdmin.id;
    mainAdminToken = signUserAccessToken({
      id: mainAdmin.id,
      email: mainAdmin.email,
      name: mainAdmin.name,
      role: 'ADMIN' as never,
    });

    const guestUser = await prisma.client.user.create({
      data: {
        email: guestEmail,
        name: 'Lockout Guest',
        role: 'GUEST',
        isActive: true,
        passwordHash: userHash,
        emailVerifiedAt: new Date(),
        referralCode: `ATG${String(ts).slice(-5)}`,
      },
    });
    guestUserId = guestUser.id;
  }, 30_000);

  afterAll(async () => {
    process.env.ADMIN_REQUIRE_OTP = originalOtpFlag;
    if (prisma) {
      const users = await prisma.client.user.findMany({ where: { email: { in: allEmails } }, select: { id: true } });
      const userIds = users.map((u) => u.id);
      if (userIds.length > 0) {
        await prisma.client.auditLog.deleteMany({
          where: { OR: [{ actorId: { in: userIds } }, { entityId: { in: [...userIds, ...allEmails] } }] },
        });
        await prisma.client.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
        await prisma.client.user.deleteMany({ where: { id: { in: userIds } } });
      }
      await prisma.client.otpCode.deleteMany({ where: { email: { in: allEmails } } });
      await prisma.client.loginAttempt.deleteMany({
        where: { scopeKey: { in: [...allEmails.map((e) => `email:${e}`), 'ip:::ffff:127.0.0.1', 'ip:127.0.0.1'] } },
      });
    }
    await app?.close();
  });

  it('creates admin team member with temp password, blocks self-deactivation, updates sign-in email via OTP, and unlocks locked logins', async () => {
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${mainAdminToken}` };

    const listBefore = await request(srv).get('/api/v1/admin/team').set(auth).expect(200);
    expect(Array.isArray(listBefore.body)).toBe(true);

    const createdRes = await request(srv).post('/api/v1/admin/team').set(auth).send({ name: 'Second Admin', email: secondAdminEmail }).expect(201);
    secondAdminId = createdRes.body.admin.id;
    expect(createdRes.body.admin.mustChangePassword).toBe(true);
    expect(createdRes.body.temporaryPassword.length).toBeGreaterThanOrEqual(10);

    await request(srv).post('/api/v1/admin/team').set(auth).send({ name: 'Dup Admin', email: secondAdminEmail }).expect(409);

    const loginRes = await request(srv).post('/api/v1/auth/admin/login/start').send({ email: secondAdminEmail, password: createdRes.body.temporaryPassword }).expect(200);
    expect(loginRes.body.auth.user.mustChangePassword).toBe(true);

    await request(srv).patch(`/api/v1/admin/team/${mainAdminId}/status`).set(auth).send({ isActive: false, reason: 'Self' }).expect(400);

    const deact = await request(srv).patch(`/api/v1/admin/team/${secondAdminId}/status`).set(auth).send({ isActive: false, reason: 'Offboarded' }).expect(200);
    expect(deact.body.isActive).toBe(false);
    const react = await request(srv).patch(`/api/v1/admin/team/${secondAdminId}/status`).set(auth).send({ isActive: true, reason: 'Returned' }).expect(200);
    expect(react.body.isActive).toBe(true);

    await request(srv).post('/api/v1/admin/team/email-change/request').set(auth).send({ newEmail: changedAdminEmail, currentPassword: 'WrongPassword1!' }).expect(401);
    await request(srv).post('/api/v1/admin/team/email-change/request').set(auth).send({ newEmail: changedAdminEmail, currentPassword: adminPw }).expect(200);
    const otpMail = [...sentMails].reverse().find((m) => m.to === changedAdminEmail && m.code);
    expect(otpMail?.code).toMatch(/^\d{6}$/);

    const confirmRes = await request(srv).post('/api/v1/admin/team/email-change/confirm').set(auth).send({ newEmail: changedAdminEmail, code: otpMail!.code }).expect(200);
    expect(confirmRes.body.user.email).toBe(changedAdminEmail);
    mainAdminToken = confirmRes.body.accessToken;

    for (let i = 0; i < 5; i += 1) {
      await request(srv).post('/api/v1/auth/login').send({ email: guestEmail, password: `WrongPw${i}99` }).expect(401);
    }
    await request(srv).post('/api/v1/auth/login').send({ email: guestEmail, password: userPw }).expect(429);
    await request(srv).post(`/api/v1/admin/users/${guestUserId}/unlock-login`).set({ Authorization: `Bearer ${mainAdminToken}` }).expect(200);

    const afterUnlock = await request(srv).post('/api/v1/auth/login').send({ email: guestEmail, password: userPw }).expect(200);
    expect(afterUnlock.body.user.email).toBe(guestEmail);

    await prisma.client.loginAttempt.upsert({
      where: { scopeKey: `email:${guestEmail}` },
      update: { failedCount: 5, lockedUntil: new Date(Date.now() + 600_000) },
      create: { scopeKey: `email:${guestEmail}`, failedCount: 5, lockedUntil: new Date(Date.now() + 600_000) },
    });
    const cli = spawnSync('node', ['dist/scripts/unlock-auth.js', guestEmail], {
      cwd: path.join(repoRoot, 'apps/backend'),
      encoding: 'utf8',
    });
    expect(cli.status).toBe(0);
    expect(cli.stdout).toContain(`Unlocked sign-in for ${guestEmail}`);
    expect(await prisma.client.loginAttempt.findUnique({ where: { scopeKey: `email:${guestEmail}` } })).toBeNull();
  }, 25_000);
});
