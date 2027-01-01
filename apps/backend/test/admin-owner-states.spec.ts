import { jest } from '@jest/globals';
import dotenv from 'dotenv';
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

describe('admin-owner-states: server-enforced owner approval state transitions & KYC auto-reopen', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const ts = Date.now();
  const adminEmail = `aos-admin-${ts}@letgethome.com`;
  const ownerEmail = `aos-owner-${ts}@letgethome.com`;
  const allEmails = [adminEmail, ownerEmail];

  let adminToken = '';
  let ownerProfileId = '';
  let ownerToken = '';

  beforeAll(async () => {
    jest.setTimeout(30_000);
    const noopMailer: MailerProvider = {
      sendOtp: async () => {},
      sendTemplateEmail: async () => {},
    };
    const modRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(noopMailer)
      .compile();

    app = modRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const pwHash = await hashPassword('OwnerStatePass2026!');
    const adminUser = await prisma.client.user.create({
      data: {
        email: adminEmail,
        name: 'State Admin',
        role: 'ADMIN',
        isActive: true,
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
        referralCode: `OSA${String(ts).slice(-5)}`,
      },
    });
    adminToken = signUserAccessToken({
      id: adminUser.id,
      email: adminUser.email,
      name: adminUser.name,
      role: 'ADMIN' as never,
    });

    const ownerUser = await prisma.client.user.create({
      data: {
        email: ownerEmail,
        name: 'State Owner',
        role: 'OWNER',
        isActive: true,
        passwordHash: pwHash,
        emailVerifiedAt: new Date(),
        referralCode: `OSO${String(ts).slice(-5)}`,
        ownerProfile: { create: { businessName: `State Stays ${ts}`, status: 'PENDING' } },
      },
      include: { ownerProfile: true },
    });
    ownerProfileId = ownerUser.ownerProfile!.id;
    ownerToken = signUserAccessToken({
      id: ownerUser.id,
      email: ownerUser.email,
      name: ownerUser.name,
      role: 'OWNER' as never,
      ownerStatus: 'PENDING' as never,
    });
  }, 30_000);

  afterAll(async () => {
    if (prisma) {
      const users = await prisma.client.user.findMany({ where: { email: { in: allEmails } }, select: { id: true } });
      const userIds = users.map((u) => u.id);
      if (userIds.length > 0) {
        await prisma.client.auditLog.deleteMany({
          where: { OR: [{ actorId: { in: userIds } }, { entityId: { in: [...userIds, ownerProfileId] } }] },
        });
        await prisma.client.document.deleteMany({ where: { ownerId: ownerProfileId } });
        await prisma.client.ownerProfile.deleteMany({ where: { userId: { in: userIds } } });
        await prisma.client.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
        await prisma.client.user.deleteMany({ where: { id: { in: userIds } } });
      }
      await prisma.client.job.deleteMany({ where: { payload: { path: ['to'], string_contains: `${ts}` } } });
    }
    await app?.close();
  });

  it('allows only valid owner transitions per state and reopens REJECTED when owner uploads KYC docs', async () => {
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${adminToken}` };

    // PENDING blocks suspend / reinstate / reopen
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/suspend`).set(auth).send({ reason: 'Invalid' }).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reinstate`).set(auth).send({}).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reopen`).set(auth).send({ reason: 'Invalid' }).expect(400);

    // PENDING -> request-documents stays PENDING; reject -> REJECTED
    const reqDocs = await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/request-documents`).set(auth).send({ reason: 'Clear PAN needed' }).expect(201);
    expect(reqDocs.body.status).toBe('PENDING');

    const rejected = await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/reject`).set(auth).send({ reason: 'Blurry PAN' }).expect(200);
    expect(rejected.body.status).toBe('REJECTED');

    // REJECTED blocks approve / reject / suspend / reinstate / request-documents
    await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/approve`).set(auth).expect(400);
    await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/reject`).set(auth).send({ reason: 'Again' }).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/suspend`).set(auth).send({ reason: 'No' }).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reinstate`).set(auth).send({}).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/request-documents`).set(auth).send({ reason: 'Need more' }).expect(400);

    // Owner KYC re-submission auto-reopens REJECTED -> PENDING
    await request(srv).post('/api/v1/owner/documents').set('Authorization', `Bearer ${ownerToken}`).send({ docType: 'PAN', storageKey: `docs/aos-${ts}.pdf` }).expect(201);
    const afterDoc = await prisma.client.ownerProfile.findUnique({ where: { id: ownerProfileId } });
    expect(afterDoc?.status).toBe('PENDING');

    // Admin reject -> reopen (requires reason) -> approve -> APPROVED
    await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/reject`).set(auth).send({ reason: 'Mismatch' }).expect(200);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reopen`).set(auth).send({ reason: 'x' }).expect(400);
    const reopened = await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reopen`).set(auth).send({ reason: 'Re-verified manually' }).expect(201);
    expect(reopened.body.status).toBe('PENDING');

    const approved = await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/approve`).set(auth).expect(200);
    expect(approved.body.status).toBe('APPROVED');

    // APPROVED -> request-documents stays APPROVED; approve/reject/reopen/reinstate blocked; suspend -> SUSPENDED
    const reqApproved = await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/request-documents`).set(auth).send({ reason: 'Annual renewal' }).expect(201);
    expect(reqApproved.body.status).toBe('APPROVED');
    await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/approve`).set(auth).expect(400);
    await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/reject`).set(auth).send({ reason: 'No' }).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reopen`).set(auth).send({ reason: 'No' }).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reinstate`).set(auth).send({}).expect(400);

    const suspended = await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/suspend`).set(auth).send({ reason: 'Violation' }).expect(201);
    expect(suspended.body.status).toBe('SUSPENDED');

    // SUSPENDED blocks everything except reinstate -> APPROVED
    await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/approve`).set(auth).expect(400);
    await request(srv).patch(`/api/v1/admin/owners/${ownerProfileId}/reject`).set(auth).send({ reason: 'No' }).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/request-documents`).set(auth).send({ reason: 'No' }).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reopen`).set(auth).send({ reason: 'No' }).expect(400);
    await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/suspend`).set(auth).send({ reason: 'No' }).expect(400);

    const reinstated = await request(srv).post(`/api/v1/admin/owners/${ownerProfileId}/reinstate`).set(auth).send({ reason: 'Cleared' }).expect(201);
    expect(reinstated.body.status).toBe('APPROVED');
  });
});
