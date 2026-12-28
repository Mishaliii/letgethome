import dotenv from 'dotenv';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import jwt from 'jsonwebtoken';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('S14: Owner Panel Endpoints & Pending Approval Guard', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ownerToken: string;
  let ownerUserId: string;
  let ownerProfileId: string;
  const uploadedKeys: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const user = await prisma.client.user.create({
      data: {
        email: `s14-owner-${Date.now()}@letgethome.com`,
        name: 'S14 Test Owner',
        role: 'OWNER',
        referralCode: `S14${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        ownerProfile: {
          create: {
            businessName: 'S14 Pending Stays',
            status: 'PENDING',
          },
        },
      },
      include: { ownerProfile: true },
    });
    ownerUserId = user.id;
    ownerProfileId = user.ownerProfile!.id;
    ownerToken = jwt.sign(
      { sub: user.id, email: user.email, role: 'OWNER' },
      process.env.JWT_SECRET!,
      { expiresIn: '1h' },
    );
  });

  afterAll(async () => {
    for (const key of uploadedKeys) {
      const target = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? './uploads', key);
      await fs.rm(target, { force: true }).catch(() => {});
    }
    if (prisma && ownerUserId) {
      await prisma.client.document.deleteMany({ where: { ownerId: ownerProfileId } });
      await prisma.client.auditLog.deleteMany({ where: { actorId: ownerUserId } });
      await prisma.client.ownerProfile.deleteMany({ where: { id: ownerProfileId } });
      await prisma.client.user.deleteMany({ where: { id: ownerUserId } });
    }
    if (app) await app.close();
  });

  it('allows PENDING owner on /owner/profile and /owner/documents, blocks approved-only routes with 403', async () => {
    const profileRes = await request(app.getHttpServer())
      .get('/api/v1/owner/profile')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.status).toBe('PENDING');

    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/owner/profile')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ businessName: 'S14 Updated Stays', bankAccountJson: { ifsc: 'SBIN0001234' } });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.businessName).toBe('S14 Updated Stays');

    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/files/upload?folder=docs')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', PNG_1X1, 'kyc.png');
    expect(uploadRes.status).toBe(201);
    uploadedKeys.push(uploadRes.body.storageKey);

    const docRes = await request(app.getHttpServer())
      .post('/api/v1/owner/documents')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ docType: 'BUSINESS_ID', storageKey: uploadRes.body.storageKey });
    expect(docRes.status).toBe(201);
    expect(docRes.body.status).toBe('PENDING');

    const bookingsBlocked = await request(app.getHttpServer())
      .get('/api/v1/owner/bookings')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(bookingsBlocked.status).toBe(403);

    const ledgerBlocked = await request(app.getHttpServer())
      .get('/api/v1/owner/ledger')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ledgerBlocked.status).toBe(403);
  });

  it('allows APPROVED owner to read bookings, ledger, reviews, local files, and catalog meta', async () => {
    await prisma.client.ownerProfile.update({
      where: { id: ownerProfileId },
      data: { status: 'APPROVED', approvedAt: new Date() },
    });

    const [metaRes, bksRes, ldgRes, revRes] = await Promise.all([
      request(app.getHttpServer()).get('/api/v1/properties/meta'),
      request(app.getHttpServer()).get('/api/v1/owner/bookings').set('Authorization', `Bearer ${ownerToken}`),
      request(app.getHttpServer()).get('/api/v1/owner/ledger').set('Authorization', `Bearer ${ownerToken}`),
      request(app.getHttpServer()).get('/api/v1/owner/reviews').set('Authorization', `Bearer ${ownerToken}`),
    ]);

    expect(metaRes.status).toBe(200);
    expect(Array.isArray(metaRes.body.cities)).toBe(true);
    expect(metaRes.body.cities.length).toBeGreaterThanOrEqual(3);
    expect(bksRes.status).toBe(200);
    expect(ldgRes.status).toBe(200);
    expect(typeof ldgRes.body.netBalancePaise).toBe('number');
    expect(revRes.status).toBe(200);

    if (uploadedKeys[0]) {
      const unauthServe = await request(app.getHttpServer()).get(`/api/v1/files/local/${uploadedKeys[0]}`);
      expect(unauthServe.status).toBe(401);

      const serveRes = await request(app.getHttpServer())
        .get(`/api/v1/files/local/${uploadedKeys[0]}`)
        .set('Authorization', `Bearer ${ownerToken}`);
      expect(serveRes.status).toBe(200);
    }
  });
});
