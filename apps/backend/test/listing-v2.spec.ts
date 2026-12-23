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
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Listing V2: Filters, Rich Details, Admin Star-Class & Review Filters', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminToken: string;
  let unconfirmedPropId: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const admin = await prisma.client.user.findFirstOrThrow({ where: { role: 'ADMIN' } });
    adminToken = jwt.sign({ sub: admin.id, email: admin.email, role: 'ADMIN' }, process.env.JWT_SECRET!, {
      expiresIn: '1h',
    });

    const trv2 = await prisma.client.property.findUniqueOrThrow({ where: { referenceCode: 'LGH-TRV-002' } });
    unconfirmedPropId = trv2.id;
  });

  afterAll(async () => {
    if (prisma && unconfirmedPropId) {
      await prisma.client.property.update({
        where: { id: unconfirmedPropId },
        data: { starClass: 3, starClassConfirmed: false },
      });
      await prisma.client.auditLog.deleteMany({
        where: { entityId: unconfirmedPropId, action: 'PROPERTY_STAR_CLASS_UPDATED' },
      });
    }
    if (app) await app.close();
  });

  it('filters stays by starClass, minRating, minBedrooms, and multiple amenities while hiding unconfirmed stars', async () => {
    const unconfirmedDetail = await request(app.getHttpServer()).get('/api/v1/properties/LGH-TRV-002');
    expect(unconfirmedDetail.status).toBe(200);
    expect(unconfirmedDetail.body.starClass).toBeNull();

    const search4Star = await request(app.getHttpServer()).get('/api/v1/search?starClass=4');
    expect(search4Star.status).toBe(200);
    const refs4Star = search4Star.body.items.map((i: { referenceCode: string }) => i.referenceCode);
    expect(refs4Star).toContain('LGH-KOC-002');
    expect(refs4Star).not.toContain('LGH-KLM-002'); // unconfirmed 4-star stays hidden

    const multiFilter = await request(app.getHttpServer()).get(
      '/api/v1/search?minBedrooms=2&minRating=4.0&amenities=wifi,pool',
    );
    expect(multiFilter.status).toBe(200);
    expect(multiFilter.body.items.length).toBeGreaterThanOrEqual(1);
    for (const item of multiFilter.body.items) {
      expect(item.bedrooms).toBeGreaterThanOrEqual(2);
      expect(item.reviewSummary.averageRating).toBeGreaterThanOrEqual(4.0);
      expect(item.topAmenities.length).toBeLessThanOrEqual(5);
    }
  });

  it('returns grouped amenities, nearbyPlaces, faqs, policies, hostCard, and room specs on detail', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/properties/LGH-KOC-001');
    expect(res.status).toBe(200);
    expect(res.body.starClass).toBe(3);
    expect(res.body.bedrooms).toBe(1);
    expect(res.body.groupedAmenities.length).toBeGreaterThanOrEqual(3);
    expect(res.body.nearbyPlaces.length).toBeGreaterThanOrEqual(2);
    expect(res.body.faqs.length).toBeGreaterThanOrEqual(3);
    expect(res.body.policies).toBeDefined();
    expect(res.body.hostCard.ownerName).toBeTruthy();
    expect(res.body.rooms[0].sizeSqm).toBeGreaterThan(0);
    expect(res.body.reviewSummary.subScores.cleanliness).toBeGreaterThan(0);
    expect(Array.isArray(res.body.otherOwnerProperties)).toBe(true);
    expect(res.body.otherOwnerProperties.length).toBeLessThanOrEqual(3);
    for (const sibling of res.body.otherOwnerProperties) {
      expect(sibling.id).not.toBe(res.body.id);
      expect(sibling.referenceCode).not.toBe('LGH-KOC-001');
    }
  });

  it('filters and paginates GET /properties/:id/reviews by guestType and sort', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/properties/LGH-KOC-001/reviews?guestType=business&sort=highest&page=1&limit=2',
    );
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThanOrEqual(1);
    expect(res.body.items.length).toBeLessThanOrEqual(2);
    expect(res.body.total).toBeGreaterThanOrEqual(res.body.items.length);
    for (const r of res.body.items) {
      expect(r.guestType).toBe('business');
    }
    expect(res.body.reviewSummary.label).toBeTruthy();
  });

  it('allows ADMIN to confirm starClass via PATCH /admin/properties/:id/star-class', async () => {
    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/admin/properties/${unconfirmedPropId}/star-class`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ starClass: 3, confirmed: true });

    expect(patchRes.status).toBe(200);

    const detailAfter = await request(app.getHttpServer()).get('/api/v1/properties/LGH-TRV-002');
    expect(detailAfter.status).toBe(200);
    expect(detailAfter.body.starClass).toBe(3);
  });
});
