import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import jwt from 'jsonwebtoken';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { NotificationTemplateKey } from '@letgethome/types';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { MAILER_PROVIDER, type MailerProvider } from '../src/modules/auth/mailer.interface.js';
import { JOB_QUEUE, type JobQueue } from '../src/modules/jobs/job-queue.interface.js';
import { renderNotificationTemplate } from '../src/modules/notifications/notification-templates.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('S07: Callbacks, Notification Templates & Job Retries', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jobQueue: JobQueue;
  let adminToken: string;
  let guestToken: string;
  const createdCallbackIds: string[] = [];
  const createdJobIds: string[] = [];
  const sentEmails: Array<{ to: string; subject: string; text: string }> = [];
  const originalCronSecret = process.env.CRON_SECRET;
  const originalAdminAlert = process.env.ADMIN_ALERT_EMAIL;

  beforeAll(async () => {
    process.env.CRON_SECRET = 'test-cron-secret-s07';
    process.env.ADMIN_ALERT_EMAIL = 'alerts-test@letgethome.com';
    const testMailer: MailerProvider = {
      sendOtp: async () => {},
      sendGiftCard: async () => {},
      sendEmail: async (to, subject, _html, text) => {
        sentEmails.push({ to, subject, text });
      },
    };

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MAILER_PROVIDER)
      .useValue(testMailer)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    jobQueue = app.get<JobQueue>(JOB_QUEUE);

    const secret = process.env.JWT_SECRET!;
    adminToken = jwt.sign({ sub: crypto.randomUUID(), email: 'admin@letgethome.com', role: 'ADMIN' }, secret, {
      expiresIn: '15m',
    });
    guestToken = jwt.sign({ sub: crypto.randomUUID(), email: 'guest@letgethome.com', role: 'GUEST' }, secret, {
      expiresIn: '15m',
    });
  });

  afterAll(async () => {
    try {
      if (createdCallbackIds.length > 0) {
        await prisma.client.callback.deleteMany({ where: { id: { in: createdCallbackIds } } });
      }
      if (createdJobIds.length > 0) {
        await prisma.client.job.deleteMany({ where: { id: { in: createdJobIds } } });
      }
      await prisma.client.job.deleteMany({
        where: {
          type: 'SEND_EMAIL',
          createdAt: { gte: new Date(Date.now() - 5 * 60_000) },
        },
      });
    } finally {
      process.env.CRON_SECRET = originalCronSecret;
      if (originalAdminAlert === undefined) delete process.env.ADMIN_ALERT_EMAIL;
      else process.env.ADMIN_ALERT_EMAIL = originalAdminAlert;
      await app.close();
    }
  });

  it('renders all notification templates with non-empty subject, html, and text', () => {
    const cases: Array<[NotificationTemplateKey, Record<string, unknown>]> = [
      ['OTP', { code: '123456', expiresInMinutes: 10 }],
      ['BOOKING_CONFIRMED_GUEST', { referenceCode: 'LGH-1001', propertyName: 'Kochi Villa', totalAmountPaise: 249900 }],
      ['BOOKING_CONFIRMED_OWNER', { referenceCode: 'LGH-1001', propertyName: 'Kochi Villa', baseAmountPaise: 200000 }],
      ['BOOKING_CONFIRMED_ADMIN', { referenceCode: 'LGH-1001', propertyName: 'Kochi Villa', totalAmountPaise: 249900 }],
      ['BOOKING_CANCELLED', { referenceCode: 'LGH-1001' }],
      ['REFUND_ISSUED', { referenceCode: 'LGH-1001', refundPaise: 249900, refundTo: 'WALLET' }],
      ['OWNER_APPROVED', { ownerName: 'Ravi' }],
      ['OWNER_REJECTED', { ownerName: 'Ravi', reason: 'Missing ID proof' }],
      ['GIFT_CARD_RECEIVED', { code: 'LGHGC-ABCD1234', amountPaise: 100000, expiresAt: '2027-01-01' }],
      ['CALLBACK_RECEIVED_ADMIN', { name: 'Asha', phone: '+919876543210', preferredTime: '6 PM', city: 'Kochi' }],
    ];

    for (const [key, data] of cases) {
      const rendered = renderNotificationTemplate(key, data);
      expect(rendered.subject.length).toBeGreaterThan(3);
      expect(rendered.html).toContain('<div');
      expect(rendered.text.length).toBeGreaterThan(5);
    }
  });

  it('creates callback with preferredTime, enforces spam rate limit, and updates status via admin', async () => {
    const phone = `+91999${Math.floor(1000000 + Math.random() * 8999999)}`;

    for (let i = 0; i < 3; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/callbacks')
        .send({ name: `Test Guest ${i}`, phone, preferredTime: '5 PM - 7 PM', city: 'Kochi' })
        .expect(201);
      createdCallbackIds.push(res.body.id as string);
      expect(res.body.status).toBe('NEW');
    }

    await request(app.getHttpServer())
      .post('/api/v1/callbacks')
      .send({ name: 'Spammer', phone, city: 'Kochi' })
      .expect(429);

    await request(app.getHttpServer()).get('/api/v1/admin/callbacks').expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/admin/callbacks')
      .set('Authorization', `Bearer ${guestToken}`)
      .expect(403);

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/admin/callbacks?status=NEW')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(listRes.body.items.some((c: { id: string }) => c.id === createdCallbackIds[0])).toBe(true);

    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/callbacks/${createdCallbackIds[0]}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CALLED', notes: 'Spoke with guest' })
      .expect(200);
    expect(patchRes.body.status).toBe('CALLED');
    expect(patchRes.body.notes).toBe('Spoke with guest');

    await request(app.getHttpServer())
      .post('/api/v1/jobs/run')
      .set('x-cron-secret', 'test-cron-secret-s07')
      .expect(200);
    expect(sentEmails.some((e) => e.subject.includes('Callback Request'))).toBe(true);
  });

  it('retries failed jobs with backoff and marks FAILED after 3 attempts', async () => {
    const failType = `TEST_FAIL_${Date.now()}`;
    jobQueue.registerHandler(failType, async () => {
      throw new Error('Simulated SMTP outage');
    });

    const jobId = await jobQueue.enqueue(failType, { test: true });
    createdJobIds.push(jobId);

    for (let attempt = 1; attempt <= 2; attempt++) {
      await prisma.client.job.update({ where: { id: jobId }, data: { runAt: new Date(Date.now() - 1000) } });
      await jobQueue.runDueJobs(50);
      const row = await prisma.client.job.findUnique({ where: { id: jobId } });
      expect(row?.attempts).toBe(attempt);
      expect(row?.status).toBe('PENDING');
      expect(row?.runAt.getTime()).toBeGreaterThan(Date.now());
    }

    await prisma.client.job.update({ where: { id: jobId }, data: { runAt: new Date(Date.now() - 1000) } });
    await jobQueue.runDueJobs(50);
    const finalRow = await prisma.client.job.findUnique({ where: { id: jobId } });
    expect(finalRow?.attempts).toBe(3);
    expect(finalRow?.status).toBe('FAILED');
    expect(finalRow?.lastError).toContain('Simulated SMTP outage');
  });
});
