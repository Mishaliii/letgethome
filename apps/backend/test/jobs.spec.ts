import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { JOB_QUEUE, type JobQueue } from '../src/modules/jobs/job-queue.interface.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('JobsModule & POST /api/v1/jobs/run (Serverless Cron)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let jobQueue: JobQueue;
  const createdJobIds: string[] = [];
  const originalCronSecret = process.env.CRON_SECRET;

  beforeAll(async () => {
    process.env.CRON_SECRET = 'test-cron-secret-deploy-prep';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    jobQueue = app.get<JobQueue>(JOB_QUEUE);
  });

  afterAll(async () => {
    try {
      if (createdJobIds.length > 0) {
        await prisma.client.job.deleteMany({ where: { id: { in: createdJobIds } } });
      }
    } finally {
      process.env.CRON_SECRET = originalCronSecret;
      await app.close();
    }
  });

  it('rejects missing or invalid CRON_SECRET with 401', async () => {
    await request(app.getHttpServer()).post('/api/v1/jobs/run').expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/jobs/run')
      .set('x-cron-secret', 'wrong-secret')
      .expect(401);
  });

  it('runs due PING job and ignores future jobs when CRON_SECRET is valid', async () => {
    const dueId = await jobQueue.enqueue('PING', { source: 'test' }, new Date(Date.now() - 1_000));
    const futureId = await jobQueue.enqueue('PING', { source: 'future' }, new Date(Date.now() + 3_600_000));
    createdJobIds.push(dueId, futureId);

    const res = await request(app.getHttpServer())
      .post('/api/v1/jobs/run')
      .set('x-cron-secret', 'test-cron-secret-deploy-prep')
      .expect(200);

    expect(res.body.ok).toBe(true);
    expect(res.body.processed).toBeGreaterThanOrEqual(1);

    const [dueRow, futureRow] = await Promise.all([
      prisma.client.job.findUniqueOrThrow({ where: { id: dueId } }),
      prisma.client.job.findUniqueOrThrow({ where: { id: futureId } }),
    ]);
    expect(dueRow.status).toBe('DONE');
    expect(futureRow.status).toBe('PENDING');
  });
});
