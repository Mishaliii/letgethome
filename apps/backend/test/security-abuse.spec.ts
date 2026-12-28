import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { UserRole } from '@letgethome/types';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { signUserAccessToken } from '../src/modules/auth/auth-token.util.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Security Abuse Rate Limits & Client Bundle Secret Check', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const runId = Date.now();
  const guestEmail = `sec-abuse-${runId}@letgethome.com`;
  let guestId = '';
  let guestToken = '';
  let sampleRoomId = '';
  let samplePlanId = '';
  const createdCallbackIds: string[] = [];

  const mockMailer: MailerProvider = {
    async sendOtp() {},
    async sendGiftCard() {},
    async sendEmail() {},
  };

  beforeAll(async () => {
    if (!process.env.JWT_SECRET) process.env.JWT_SECRET = 'test-jwt-secret-abuse';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(mockMailer)
      .compile();

    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const user = await prisma.client.user.create({
      data: {
        email: guestEmail,
        name: 'Abuse Tester',
        role: UserRole.GUEST,
        referralCode: `SECABUSE${String(runId).slice(-6)}`,
        emailVerifiedAt: new Date(),
      },
    });
    guestId = user.id;
    await prisma.client.wallet.create({ data: { userId: user.id, balancePaise: 0 } });
    guestToken = signUserAccessToken({ id: user.id, email: user.email, role: UserRole.GUEST });

    const plan = await prisma.client.ratePlan.findFirstOrThrow({
      where: { type: 'HOURLY', slotHours: 3, isActive: true, room: { property: { status: 'ACTIVE' } } },
    });
    sampleRoomId = plan.roomId;
    samplePlanId = plan.id;

    await prisma.client.rateLimitHit.deleteMany({
      where: { scopeKey: { in: ['127.0.0.1', '::ffff:127.0.0.1', '::1', guestId.toLowerCase()] } },
    });
  });

  afterAll(async () => {
    try {
      await prisma.client.rateLimitHit.deleteMany({
        where: { scopeKey: { in: ['127.0.0.1', '::ffff:127.0.0.1', '::1', guestId.toLowerCase()] } },
      });
      if (createdCallbackIds.length > 0) {
        await prisma.client.job.deleteMany({
          where: { OR: createdCallbackIds.map((id) => ({ payload: { path: ['data', 'callbackId'], equals: id } })) },
        });
        await prisma.client.callback.deleteMany({ where: { id: { in: createdCallbackIds } } });
      }
      if (guestId) {
        await prisma.client.wallet.deleteMany({ where: { userId: guestId } });
        await prisma.client.user.deleteMany({ where: { id: guestId } });
      }
    } finally {
      await app.close();
    }
  });

  it('enforces Postgres-backed IP rate limits on POST /callbacks (10 per 15m)', async () => {
    for (let i = 0; i < 10; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/callbacks')
        .send({ name: `Caller ${i}`, phone: `+919899${String(runId).slice(-4)}${String(i).padStart(2, '0')}` })
        .expect(201);
      createdCallbackIds.push(res.body.id as string);
    }
    await request(app.getHttpServer())
      .post('/api/v1/callbacks')
      .send({ name: 'Caller 11', phone: `+919800${String(runId).slice(-6)}` })
      .expect(429);
  });

  it('enforces Postgres-backed per-user rate limits on POST /reviews, coupon checks in quote, and gift card redeem', async () => {
    // 5 review hits max per hour -> 6th returns 429
    for (let i = 0; i < 5; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/reviews')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ bookingId: '00000000-0000-4000-8000-000000000001', rating: 5 })
        .expect(404);
    }
    await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ bookingId: '00000000-0000-4000-8000-000000000001', rating: 5 })
      .expect(429);

    // 15 coupon quote checks per user -> 16th returns 429, while quote without couponCode still works
    for (let i = 0; i < 15; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/bookings/quote')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({
          roomId: sampleRoomId,
          ratePlanId: samplePlanId,
          type: 'HOURLY',
          startAt: '2027-08-20T10:00:00.000Z',
          hours: 3,
          couponCode: 'NONEXISTENT',
        })
        .expect(400);
    }
    await request(app.getHttpServer())
      .post('/api/v1/bookings/quote')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        roomId: sampleRoomId,
        ratePlanId: samplePlanId,
        type: 'HOURLY',
        startAt: '2027-08-20T10:00:00.000Z',
        hours: 3,
        couponCode: 'NONEXISTENT',
      })
      .expect(429);

    await request(app.getHttpServer())
      .post('/api/v1/bookings/quote')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        roomId: sampleRoomId,
        ratePlanId: samplePlanId,
        type: 'HOURLY',
        startAt: '2027-08-20T10:00:00.000Z',
        hours: 3,
      })
      .expect(200);

    // 10 gift card redeems per user -> 11th returns 429
    for (let i = 0; i < 10; i++) {
      await request(app.getHttpServer())
        .post('/api/v1/gift-cards/redeem')
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ code: `FAKECODE${i}` })
        .expect(404);
    }
    await request(app.getHttpServer())
      .post('/api/v1/gift-cards/redeem')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ code: 'FAKECODE11' })
      .expect(429);
  });

  it('keeps server secret variable names out of client source files and Next static JS chunks', async () => {
    const secretEnvNames = [
      'DATABASE_URL',
      'DIRECT_URL',
      'JWT_SECRET',
      'CRON_SECRET',
      'RAZORPAY_KEY_SECRET',
      'RAZORPAY_WEBHOOK_SECRET',
      'RESEND_API_KEY',
      'SMTP_PASS',
      'GEMINI_API_KEY',
      'GOOGLE_PLACES_API_KEY',
    ];
    const webSrcDir = path.resolve(__dirname, '../../web/src');
    async function walk(dir: string): Promise<string[]> {
      const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
      const files: string[] = [];
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) files.push(...(await walk(full)));
        else if (e.name.endsWith('.ts') || e.name.endsWith('.tsx') || e.name.endsWith('.js')) files.push(full);
      }
      return files;
    }

    for (const file of await walk(webSrcDir)) {
      const content = await fs.readFile(file, 'utf8');
      for (const envName of secretEnvNames) {
        expect(content).not.toContain(envName);
      }
    }

    const staticChunksDir = path.resolve(__dirname, '../../web/.next/static/chunks');
    for (const chunkFile of await walk(staticChunksDir)) {
      const content = await fs.readFile(chunkFile, 'utf8');
      for (const envName of secretEnvNames) {
        expect(content).not.toContain(envName);
      }
    }
  });
});
