import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Vercel Speed (Timing, Light Health, Public Cache, Detail Bundle)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves DB-free /health and DB-checked /health/db with Server-Timing', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', service: 'letgethome-backend', database: 'skipped' });
    expect(res.headers['server-timing']).toContain('app;dur=');
    expect(res.headers['server-timing']).toContain('desc="0 queries"');

    const dbRes = await request(app.getHttpServer()).get('/api/v1/health/db').expect(200);
    expect(dbRes.body).toEqual({ status: 'ok', service: 'letgethome-backend', database: 'up' });
    expect(dbRes.headers['server-timing']).toContain('desc="1 queries"');
  });

  it('sets public Cache-Control on public endpoints and returns aggregated detail bundle', async () => {
    const expectedCache = 'public, s-maxage=60, stale-while-revalidate=300';

    const listRes = await request(app.getHttpServer()).get('/api/v1/properties?limit=3').expect(200);
    expect(listRes.headers['cache-control']).toBe(expectedCache);
    expect(listRes.headers['server-timing']).toContain('db;dur=');

    const bundleRes = await request(app.getHttpServer())
      .get('/api/v1/properties/LGH-KOC-001/bundle')
      .expect(200);
    expect(bundleRes.headers['cache-control']).toBe(expectedCache);
    expect(bundleRes.body.property.referenceCode).toBe('LGH-KOC-001');
    expect(Array.isArray(bundleRes.body.reviews.items)).toBe(true);
    expect(Array.isArray(bundleRes.body.similar)).toBe(true);

    const colRes = await request(app.getHttpServer()).get('/api/v1/collections').expect(200);
    expect(colRes.headers['cache-control']).toBe(expectedCache);

    const couponRes = await request(app.getHttpServer()).get('/api/v1/coupons/active').expect(200);
    expect(couponRes.headers['cache-control']).toBe(expectedCache);

    const searchRes = await request(app.getHttpServer()).get('/api/v1/search?type=HOURLY&limit=4').expect(200);
    expect(searchRes.headers['cache-control']).toBe(expectedCache);
  });

  it('never publicly caches auth refresh or user-weighted quote responses', async () => {
    const refreshRes = await request(app.getHttpServer()).post('/api/v1/auth/refresh').expect(401);
    expect(refreshRes.headers['cache-control'] ?? '').not.toContain('public');

    const bundleRes = await request(app.getHttpServer()).get('/api/v1/properties/LGH-KOC-001/bundle').expect(200);
    const room = bundleRes.body.property.rooms[0];
    const plan = room.ratePlans.find((rp: { type: string }) => rp.type === 'HOURLY') ?? room.ratePlans[0];
    const futureDate = new Date(Date.now() + 20 * 86_400_000).toISOString().slice(0, 10);

    const quoteRes = await request(app.getHttpServer())
      .post('/api/v1/bookings/quote')
      .send({
        roomId: room.id,
        ratePlanId: plan.id,
        type: plan.type,
        startAt: `${futureDate}T14:00:00+05:30`,
        hours: plan.slotHours ?? 3,
      })
      .expect(200);
    expect(quoteRes.headers['cache-control'] ?? '').not.toContain('public');
  });
});
