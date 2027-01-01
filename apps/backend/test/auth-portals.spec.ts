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
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { hashPassword } from '../src/modules/auth/password-policy.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Auth Portals (Cross-role conflicts, Owner onboarding, and Server RBAC matrix)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const sentOtps = new Map<string, string>();
  const runId = Date.now();
  const origAdminAlert = process.env.ADMIN_ALERT_EMAIL;

  const userEmail = `ap-user-${runId}@letgethome.com`;
  const ownerEmail = `ap-owner-${runId}@letgethome.com`;
  const approvedOwnerEmail = `ap-owner-app-${runId}@letgethome.com`;
  const adminEmail = `ap-admin-${runId}@letgethome.com`;
  const userPhone = `+919800${String(runId).slice(-6)}`;
  const ownerPhone = `+919811${String(runId).slice(-6)}`;
  const approvedPhone = `+919822${String(runId).slice(-6)}`;
  const allEmails = [userEmail, ownerEmail, approvedOwnerEmail, adminEmail];

  let userToken = '';
  let pendingOwnerToken = '';
  let approvedOwnerToken = '';
  let adminToken = '';
  let pendingOwnerProfileId = '';

  const mockMailer: MailerProvider = {
    async sendOtp(email: string, code: string) {
      sentOtps.set(email, code);
    },
    async sendGiftCard() {},
    async sendEmail() {},
  };

  beforeAll(async () => {
    process.env.ADMIN_ALERT_EMAIL = 'alerts-test@letgethome.com';
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-auth-portals';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    await prisma.client.otpCode.deleteMany({ where: { requestIp: { in: ['::ffff:127.0.0.1', '127.0.0.1', '::1'] } } });

    const secret = process.env.JWT_SECRET;
    const [approvedUser, adminUser] = await Promise.all([
      prisma.client.user.create({
        data: {
          email: approvedOwnerEmail,
          name: 'Approved Partner',
          phone: approvedPhone,
          role: 'OWNER',
          referralCode: `APA${String(runId).slice(-5)}`,
          passwordHash: await hashPassword('ApprovedOwner2026!'),
          emailVerifiedAt: new Date(),
          ownerProfile: {
            create: { businessName: 'Approved Villa Co', status: 'APPROVED', approvedAt: new Date() },
          },
        },
        include: { ownerProfile: true },
      }),
      prisma.client.user.create({
        data: {
          email: adminEmail,
          name: 'Portal Admin',
          role: 'ADMIN',
          referralCode: `APM${String(runId).slice(-5)}`,
          passwordHash: await hashPassword('AdminPortal2026!'),
          emailVerifiedAt: new Date(),
        },
      }),
    ]);

    approvedOwnerToken = jwt.sign({ sub: approvedUser.id, email: approvedUser.email, role: 'OWNER' }, secret, {
      expiresIn: '15m',
    });
    adminToken = jwt.sign({ sub: adminUser.id, email: adminUser.email, role: 'ADMIN' }, secret, {
      expiresIn: '15m',
    });
  });

  afterAll(async () => {
    const users = await prisma.client.user.findMany({ where: { email: { in: allEmails } }, select: { id: true } });
    const userIds = users.map((u) => u.id);
    await prisma.client.job.deleteMany({
      where: {
        OR: [
          { payload: { path: ['to'], equals: ownerEmail } },
          { payload: { path: ['data', 'email'], equals: ownerEmail } },
        ],
      },
    });
    await prisma.client.auditLog.deleteMany({
      where: { OR: [{ actorId: { in: userIds } }, { entityId: { in: [...userIds, pendingOwnerProfileId, ...allEmails] } }] },
    });
    await prisma.client.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.client.loginAttempt.deleteMany({
      where: { scopeKey: { in: allEmails.map((e) => `email:${e}`) } },
    });
    await prisma.client.pendingSignup.deleteMany({ where: { email: { in: allEmails } } });
    await prisma.client.otpCode.deleteMany({ where: { email: { in: allEmails } } });
    await prisma.client.ownerProfile.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.client.user.deleteMany({ where: { id: { in: userIds } } });
    if (origAdminAlert === undefined) delete process.env.ADMIN_ALERT_EMAIL;
    else process.env.ADMIN_ALERT_EMAIL = origAdminAlert;
    await app.close();
  });

  it('registers User and Owner with 12+ policy, blocks cross-role conflicts without overwriting, and alerts admin', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ name: 'Riya User', email: userEmail, phone: userPhone, password: 'RiyaUser2026!', confirmPassword: 'RiyaUser2026!' })
      .expect(200);

    const userVerify = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: userEmail, code: sentOtps.get(userEmail)! })
      .expect(200);
    userToken = userVerify.body.accessToken;
    expect(userVerify.body.user.role).toBe('GUEST');

    // User email cannot register as Owner and name/role stay unchanged
    const conflictSignup = await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'OWNER',
        name: 'Hijack Name',
        businessName: 'Hijack Stays',
        phone: ownerPhone,
        email: userEmail,
        password: 'OwnerPass2026!',
        confirmPassword: 'OwnerPass2026!',
      })
      .expect(409);
    expect(conflictSignup.body.message).toContain('registered as a user account');

    // User email cannot escalate to OWNER via OTP verify either
    await prisma.client.otpCode.updateMany({
      where: { email: userEmail },
      data: { createdAt: new Date(Date.now() - 65_000) },
    });
    await request(app.getHttpServer()).post('/api/v1/auth/otp/request').send({ email: userEmail }).expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: userEmail, code: sentOtps.get(userEmail)!, role: 'OWNER', name: 'Hijack Name' })
      .expect(409);

    const stillUser = await prisma.client.user.findUniqueOrThrow({ where: { email: userEmail } });
    expect(stillUser.role).toBe('GUEST');
    expect(stillUser.name).toBe('Riya User');

    // Wrong portal password login returns clear 409; Admin blocked from /auth/login
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: userEmail, password: 'RiyaUser2026!', expectedRole: 'OWNER' })
      .expect(409);
    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: adminEmail, password: 'AdminPortal2026!' })
      .expect(409);

    // Owner signup requires phone + businessName + 12+ password
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ role: 'OWNER', name: 'Arun Owner', email: ownerEmail, password: 'OwnerPass2026!', confirmPassword: 'OwnerPass2026!' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({
        role: 'OWNER',
        name: 'Arun Owner',
        businessName: 'Vembanad Retreat',
        phone: ownerPhone,
        email: ownerEmail,
        password: 'OwnerPass2026!',
        confirmPassword: 'OwnerPass2026!',
      })
      .expect(200);

    const ownerVerify = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({ email: ownerEmail, code: sentOtps.get(ownerEmail)! })
      .expect(200);
    pendingOwnerToken = ownerVerify.body.accessToken;
    expect(ownerVerify.body.user.role).toBe('OWNER');
    expect(ownerVerify.body.user.ownerStatus).toBe('PENDING');
    expect(ownerVerify.body.user.phone).toBe(ownerPhone);

    const pendingOwner = await prisma.client.ownerProfile.findUniqueOrThrow({ where: { userId: ownerVerify.body.user.id } });
    pendingOwnerProfileId = pendingOwner.id;

    // Owner signup enqueues admin notification job
    const jobs = await prisma.client.job.findMany({ where: { type: 'SEND_EMAIL' }, orderBy: { createdAt: 'desc' }, take: 10 });
    expect(jobs.some((j) => (j.payload as { template?: string; data?: { email?: string } })?.template === 'OWNER_SIGNUP_ADMIN' && (j.payload as { data?: { email?: string } })?.data?.email === ownerEmail)).toBe(true);

    // Owner email cannot sign up as GUEST
    await request(app.getHttpServer())
      .post('/api/v1/auth/signup')
      .send({ role: 'GUEST', name: 'Arun Guest', email: ownerEmail, password: 'GuestPass2026!', confirmPassword: 'GuestPass2026!' })
      .expect(409);
  });

  it('rejects wrong roles on all audited owner and admin endpoints on the server', async () => {
    const ownerRoutes: Array<{ method: 'get' | 'post'; path: string; approvedOnly?: boolean }> = [
      { method: 'get', path: '/api/v1/owner/profile' },
      { method: 'get', path: '/api/v1/owner/properties', approvedOnly: true },
      { method: 'post', path: '/api/v1/owner/properties', approvedOnly: true },
      { method: 'get', path: '/api/v1/owner/bookings', approvedOnly: true },
      { method: 'get', path: '/api/v1/owner/ledger', approvedOnly: true },
      { method: 'get', path: '/api/v1/owner/reviews', approvedOnly: true },
    ];

    const adminRoutes: Array<{ method: 'get' | 'post' | 'patch'; path: string }> = [
      { method: 'get', path: '/api/v1/admin/dashboard' },
      { method: 'get', path: '/api/v1/admin/owners' },
      { method: 'patch', path: `/api/v1/admin/owners/${pendingOwnerProfileId}/approve` },
      { method: 'get', path: '/api/v1/admin/properties' },
      { method: 'get', path: '/api/v1/admin/bookings' },
      { method: 'get', path: '/api/v1/admin/payouts' },
      { method: 'get', path: '/api/v1/admin/users' },
      { method: 'get', path: '/api/v1/admin/coupons' },
      { method: 'get', path: '/api/v1/admin/settings' },
      { method: 'get', path: '/api/v1/admin/audit-logs' },
      { method: 'get', path: '/api/v1/admin/callbacks' },
      { method: 'get', path: '/api/v1/admin/faqs' },
    ];

    for (const r of ownerRoutes) {
      await request(app.getHttpServer())[r.method](r.path).expect(401);
      await request(app.getHttpServer())[r.method](r.path).set('Authorization', `Bearer ${userToken}`).expect(403);
      await request(app.getHttpServer())[r.method](r.path).set('Authorization', `Bearer ${adminToken}`).expect(403);
      if (r.approvedOnly) {
        await request(app.getHttpServer())[r.method](r.path).set('Authorization', `Bearer ${pendingOwnerToken}`).expect(403);
      }
    }

    for (const r of adminRoutes) {
      await request(app.getHttpServer())[r.method](r.path).expect(401);
      await request(app.getHttpServer())[r.method](r.path).set('Authorization', `Bearer ${userToken}`).expect(403);
      await request(app.getHttpServer())[r.method](r.path).set('Authorization', `Bearer ${approvedOwnerToken}`).expect(403);
    }

    // Admin rejects -> cannot approve directly (400) -> reopens review -> approves owner
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/owners/${pendingOwnerProfileId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Missing ID proof' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/owners/${pendingOwnerProfileId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);
    await request(app.getHttpServer())
      .post(`/api/v1/admin/owners/${pendingOwnerProfileId}/reopen`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Updated ID proof provided' })
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/owners/${pendingOwnerProfileId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
