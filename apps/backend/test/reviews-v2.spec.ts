import dotenv from 'dotenv';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import jwt from 'jsonwebtoken';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import {
  GOOGLE_PLACES_CLIENT,
  GoogleReviewsService,
  type GooglePlacesClient,
} from '../src/modules/reviews/google-reviews.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Reviews v2 (Sub-ratings, 500-char sanitize, Single Reply, Hide+Audit, Google Level A/B)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let googleSvc: GoogleReviewsService;
  let propId = '';
  let roomId = '';
  let ratePlanId = '';
  let ownerToken = '';
  let adminId = '';
  let adminToken = '';
  let guest1Id = '';
  let guest1Token = '';
  let guest2Id = '';
  let guest2Token = '';
  let originalPlaceId: string | null = null;
  let originalPlaceConfirmed = false;
  let mockCalls = 0;
  let mockShouldFail = false;
  const createdBookingIds: string[] = [];
  const createdReviewIds: string[] = [];
  const createdUserIds: string[] = [];

  const mockGoogleClient: GooglePlacesClient = {
    async fetchPlaceDetails() {
      mockCalls += 1;
      if (mockShouldFail) {
        throw new Error('Google API 503');
      }
      return {
        rating: 4.6,
        userRatingCount: 128,
        googleMapsUri: 'https://maps.google.com/?cid=99999',
        reviews: [
          {
            rating: 5,
            text: { text: '<b>Clean rooms</b> and helpful hosts near the marina.' },
            relativePublishTimeDescription: '2 weeks ago',
            authorAttribution: { displayName: 'Arun K.' },
          },
          { rating: 4, text: { text: 'Great hourly option.' }, relativePublishTimeDescription: '1 month ago', authorAttribution: { displayName: 'Maya S.' } },
          { rating: 5, text: { text: 'Quiet night stay.' }, relativePublishTimeDescription: '1 month ago', authorAttribution: { displayName: 'Nikhil' } },
          { rating: 4, text: { text: 'Easy check-in.' }, relativePublishTimeDescription: '2 months ago', authorAttribution: { displayName: 'Divya' } },
          { rating: 5, text: { text: 'Value for money.' }, relativePublishTimeDescription: '2 months ago', authorAttribution: { displayName: 'Suresh' } },
          { rating: 3, text: { text: 'Should be truncated at 5.' }, relativePublishTimeDescription: '3 months ago', authorAttribution: { displayName: 'Extra' } },
        ],
      };
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(GOOGLE_PLACES_CLIENT)
      .useValue(mockGoogleClient)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    googleSvc = app.get(GoogleReviewsService);

    const prop = await prisma.client.property.findFirstOrThrow({
      where: { status: 'ACTIVE', reviews: { none: {} } },
      include: {
        owner: { include: { user: true } },
        rooms: { where: { isActive: true }, take: 1, include: { ratePlans: { where: { isActive: true }, take: 1 } } },
      },
    });
    propId = prop.id;
    roomId = prop.rooms[0].id;
    ratePlanId = prop.rooms[0].ratePlans[0].id;
    originalPlaceId = prop.googlePlaceId;
    originalPlaceConfirmed = prop.googlePlaceIdConfirmed;

    const admin = await prisma.client.user.findFirstOrThrow({ where: { role: 'ADMIN' } });
    adminId = admin.id;

    const g1 = await prisma.client.user.create({
      data: {
        email: `rv2-g1-${Date.now()}@letgethome.com`,
        name: 'Review Guest One',
        role: 'GUEST',
        referralCode: `RV1${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
    });
    const g2 = await prisma.client.user.create({
      data: {
        email: `rv2-g2-${Date.now()}@letgethome.com`,
        name: 'Review Guest Two',
        role: 'GUEST',
        referralCode: `RV2${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
    });
    guest1Id = g1.id;
    guest2Id = g2.id;
    createdUserIds.push(g1.id, g2.id);

    const secret = process.env.JWT_SECRET!;
    guest1Token = jwt.sign({ sub: g1.id, email: g1.email, role: 'GUEST' }, secret, { expiresIn: '15m' });
    guest2Token = jwt.sign({ sub: g2.id, email: g2.email, role: 'GUEST' }, secret, { expiresIn: '15m' });
    ownerToken = jwt.sign({ sub: prop.owner.userId, email: prop.owner.user.email, role: 'OWNER' }, secret, { expiresIn: '15m' });
    adminToken = jwt.sign({ sub: adminId, email: admin.email, role: 'ADMIN' }, secret, { expiresIn: '15m' });
  });

  afterAll(async () => {
    try {
      googleSvc.clearCache();
      if (propId) {
        await prisma.client.property.update({
          where: { id: propId },
          data: { googlePlaceId: originalPlaceId, googlePlaceIdConfirmed: originalPlaceConfirmed },
        });
        await prisma.client.auditLog.deleteMany({
          where: {
            OR: [
              { entityId: { in: [...createdReviewIds, propId] }, action: { in: ['REVIEW_HIDDEN', 'REVIEW_UNHIDDEN', 'PROPERTY_GOOGLE_PLACE_UPDATED', 'PROPERTY_UPDATED'] } },
            ],
          },
        });
      }
      if (createdReviewIds.length > 0) {
        await prisma.client.review.deleteMany({ where: { id: { in: createdReviewIds } } });
      }
      if (createdBookingIds.length > 0) {
        await prisma.client.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
      }
      if (createdUserIds.length > 0) {
        await prisma.client.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    } finally {
      await app.close();
    }
  });

  it('validates 500-char sanitization, single owner reply, admin hide with reason + audit log, and recalculation', async () => {
    const baseTime = Date.now() + 300 * 3600_000;
    const makeBooking = async (guestId: string, offsetHrs: number, status: 'CONFIRMED' | 'COMPLETED') => {
      const s = new Date(baseTime + offsetHrs * 3600_000);
      const e = new Date(s.getTime() + 3 * 3600_000);
      const b = await prisma.client.booking.create({
        data: {
          referenceCode: `RV2-${offsetHrs}-${Date.now()}`,
          guestId,
          roomId,
          ratePlanId,
          bookingType: 'HOURLY',
          startAt: s,
          endAt: e,
          bufferEndAt: new Date(e.getTime() + 3600_000),
          baseAmountPaise: 50000,
          gstPaise: 6000,
          commissionPaise: 7500,
          totalAmountPaise: 56000,
          status,
        },
      });
      createdBookingIds.push(b.id);
      return b;
    };

    const uncompleted = await makeBooking(guest1Id, 0, 'CONFIRMED');
    const b1 = await makeBooking(guest1Id, 10, 'COMPLETED');
    const b2 = await makeBooking(guest2Id, 20, 'COMPLETED');

    await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ bookingId: uncompleted.id, rating: 5 })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ bookingId: b1.id, rating: 5, comment: 'x'.repeat(501) })
      .expect(400);

    const r1 = await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({
        bookingId: b1.id,
        rating: 5,
        cleanliness: 5,
        location: 5,
        value: 4,
        facilities: 5,
        service: 5,
        guestType: 'business',
        comment: '<script>alert(1)</script>Spotless room and prompt check-in.',
      })
      .expect(201);
    createdReviewIds.push(r1.body.id as string);
    expect(r1.body.comment).toBe('alert(1)Spotless room and prompt check-in.');

    await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ bookingId: b1.id, rating: 4 })
      .expect(409);

    const r2 = await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({ bookingId: b2.id, rating: 3, comment: 'Average stay' })
      .expect(201);
    createdReviewIds.push(r2.body.id as string);

    // Owner single reply check (second reply rejected 409)
    await request(app.getHttpServer())
      .patch(`/api/v1/owner/reviews/${r1.body.id}/reply`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reply: '<b>Thanks</b> for visiting!' })
      .expect(200)
      .expect((res) => {
        expect(res.body.ownerReply).toBe('Thanks for visiting!');
      });

    await request(app.getHttpServer())
      .patch(`/api/v1/owner/reviews/${r1.body.id}/reply`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reply: 'Second reply' })
      .expect(409);

    // Average across 5 and 3 = 4.0 (count 2)
    const beforeHide = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}/reviews`).expect(200);
    expect(beforeHide.body.reviewSummary).toMatchObject({ averageRating: 4, count: 2 });

    // Hide requires reason
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/reviews/${r2.body.id}/visibility`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isHidden: true })
      .expect(400);

    await request(app.getHttpServer())
      .patch(`/api/v1/admin/reviews/${r2.body.id}/visibility`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isHidden: true, reason: 'Duplicate or off-topic content' })
      .expect(200);

    // Recalculated average excludes hidden 3-star review -> avg 5.0, count 1
    const afterHide = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}/reviews`).expect(200);
    expect(afterHide.body.reviewSummary).toMatchObject({ averageRating: 5, count: 1 });

    const audit = await prisma.client.auditLog.findFirst({
      where: { action: 'REVIEW_HIDDEN', entityId: r2.body.id as string },
    });
    expect(audit).toBeTruthy();
  });

  it('handles Google Place ID owner-suggest/admin-confirm and Level A/B google-reviews with mocked HTTP client & cache', async () => {
    const origKey = process.env.GOOGLE_PLACES_API_KEY;
    try {
      // Owner suggestion remains unconfirmed until admin confirms
      await request(app.getHttpServer())
        .patch(`/api/v1/owner/properties/${propId}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ googlePlaceId: 'ChIJ_TEST_PLACE_123' })
        .expect(200);

      await request(app.getHttpServer())
        .get(`/api/v1/properties/${propId}/google-reviews`)
        .expect(200)
        .expect((res) => {
          expect(res.body.enabled).toBe(false);
        });

      await request(app.getHttpServer())
        .patch(`/api/v1/admin/properties/${propId}/google-place`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ googlePlaceId: 'ChIJ_TEST_PLACE_123', confirmed: true })
        .expect(200);

      // Level A (no API key)
      delete process.env.GOOGLE_PLACES_API_KEY;
      googleSvc.clearCache();
      await request(app.getHttpServer())
        .get(`/api/v1/properties/${propId}/google-reviews`)
        .expect(200)
        .expect((res) => {
          expect(res.body.enabled).toBe(true);
          expect(res.body.hasLiveStats).toBe(false);
          expect(res.body.googleMapsUrl).toContain('ChIJ_TEST_PLACE_123');
        });

      // Level B (with API key + cache)
      process.env.GOOGLE_PLACES_API_KEY = 'fake-server-only-key';
      mockCalls = 0;
      mockShouldFail = false;
      const bFirst = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}/google-reviews`).expect(200);
      expect(bFirst.body.enabled).toBe(true);
      expect(bFirst.body.hasLiveStats).toBe(true);
      expect(bFirst.body.rating).toBe(4.6);
      expect(bFirst.body.totalReviews).toBe(128);
      expect(bFirst.body.reviews).toHaveLength(5);
      expect(bFirst.body.reviews[0].text).toBe('Clean rooms and helpful hosts near the marina.');
      expect(bFirst.body.attribution).toBe('Powered by Google');

      await request(app.getHttpServer()).get(`/api/v1/properties/${propId}/google-reviews`).expect(200);
      expect(mockCalls).toBe(1);

      // HTTP failure falls back silently to Level A
      googleSvc.clearCache();
      mockShouldFail = true;
      const failedRes = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}/google-reviews`).expect(200);
      expect(failedRes.body.enabled).toBe(true);
      expect(failedRes.body.hasLiveStats).toBe(false);
    } finally {
      if (origKey === undefined) delete process.env.GOOGLE_PLACES_API_KEY;
      else process.env.GOOGLE_PLACES_API_KEY = origKey;
    }
  });
});
