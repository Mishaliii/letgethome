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
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('S09: Reviews, Saved Stays, Recently Viewed & Collections', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let guest1Token: string;
  let guest2Token: string;
  let adminToken: string;
  let guest1Id: string;
  let guest2Id: string;
  let propId: string;
  let roomId: string;
  let ratePlanId: string;
  let ownerUserId: string;
  let ownerToken: string;
  let otherOwnerToken: string;
  const createdBookingIds: string[] = [];
  const createdReviewIds: string[] = [];
  const createdCollectionIds: string[] = [];
  const createdUserIds: string[] = [];
  const createdGuestTokens: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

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
    ownerUserId = prop.owner.userId;

    const otherOwner = await prisma.client.ownerProfile.findFirstOrThrow({
      where: { status: 'APPROVED', userId: { not: ownerUserId } },
      include: { user: true },
    });

    const g1 = await prisma.client.user.create({
      data: {
        email: `soc-g1-${Date.now()}@letgethome.com`,
        name: 'Social Guest 1',
        role: 'GUEST',
        referralCode: `SG1${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
    });
    const g2 = await prisma.client.user.create({
      data: {
        email: `soc-g2-${Date.now()}@letgethome.com`,
        name: 'Social Guest 2',
        role: 'GUEST',
        referralCode: `SG2${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      },
    });
    guest1Id = g1.id;
    guest2Id = g2.id;
    createdUserIds.push(g1.id, g2.id);

    const secret = process.env.JWT_SECRET!;
    guest1Token = jwt.sign({ sub: g1.id, email: g1.email, role: 'GUEST' }, secret, { expiresIn: '15m' });
    guest2Token = jwt.sign({ sub: g2.id, email: g2.email, role: 'GUEST' }, secret, { expiresIn: '15m' });
    ownerToken = jwt.sign({ sub: ownerUserId, email: prop.owner.user.email, role: 'OWNER' }, secret, { expiresIn: '15m' });
    otherOwnerToken = jwt.sign({ sub: otherOwner.userId, email: otherOwner.user.email, role: 'OWNER' }, secret, { expiresIn: '15m' });
    adminToken = jwt.sign({ sub: crypto.randomUUID(), email: 'admin@letgethome.com', role: 'ADMIN' }, secret, {
      expiresIn: '15m',
    });
  });

  afterAll(async () => {
    try {
      if (createdReviewIds.length > 0) {
        await prisma.client.auditLog.deleteMany({ where: { entityId: { in: createdReviewIds } } });
        await prisma.client.review.deleteMany({ where: { id: { in: createdReviewIds } } });
      }
      if (createdBookingIds.length > 0) {
        await prisma.client.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
      }
      if (createdCollectionIds.length > 0) {
        await prisma.client.collectionItem.deleteMany({ where: { collectionId: { in: createdCollectionIds } } });
        await prisma.client.collection.deleteMany({ where: { id: { in: createdCollectionIds } } });
      }
      if (createdGuestTokens.length > 0) {
        await prisma.client.recentlyViewed.deleteMany({ where: { guestToken: { in: createdGuestTokens } } });
      }
      if (createdUserIds.length > 0) {
        await prisma.client.wishlist.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.client.recentlyViewed.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.client.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
    } finally {
      await app.close();
    }
  });

  it('enforces COMPLETED booking eligibility, owner reply, admin hide, and aggregates', async () => {
    const t0 = new Date(Date.now() + 200 * 3600_000);
    const t1 = new Date(t0.getTime() + 3 * 3600_000);
    const t2 = new Date(t1.getTime() + 2 * 3600_000);
    const t3 = new Date(t2.getTime() + 3 * 3600_000);

    const confirmedBooking = await prisma.client.booking.create({
      data: {
        referenceCode: `SOC-CNF-${Date.now()}`,
        guestId: guest1Id,
        roomId,
        ratePlanId,
        bookingType: 'HOURLY',
        startAt: t0,
        endAt: t1,
        bufferEndAt: new Date(t1.getTime() + 3600_000),
        baseAmountPaise: 50000,
        gstPaise: 6000,
        commissionPaise: 7500,
        totalAmountPaise: 56000,
        status: 'CONFIRMED',
      },
    });
    const completedBooking = await prisma.client.booking.create({
      data: {
        referenceCode: `SOC-CMP-${Date.now()}`,
        guestId: guest1Id,
        roomId,
        ratePlanId,
        bookingType: 'HOURLY',
        startAt: t2,
        endAt: t3,
        bufferEndAt: new Date(t3.getTime() + 3600_000),
        baseAmountPaise: 50000,
        gstPaise: 6000,
        commissionPaise: 7500,
        totalAmountPaise: 56000,
        status: 'COMPLETED',
      },
    });
    createdBookingIds.push(confirmedBooking.id, completedBooking.id);

    // Not COMPLETED -> rejected
    await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ bookingId: confirmedBooking.id, rating: 5, comment: 'Too early' })
      .expect(400);

    // Wrong user -> rejected
    await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest2Token}`)
      .send({ bookingId: completedBooking.id, rating: 5 })
      .expect(403);

    // Valid COMPLETED review
    const revRes = await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ bookingId: completedBooking.id, rating: 4, comment: 'Clean and quiet stay' })
      .expect(201);
    createdReviewIds.push(revRes.body.id as string);

    // Duplicate -> 409
    await request(app.getHttpServer())
      .post('/api/v1/reviews')
      .set('Authorization', `Bearer ${guest1Token}`)
      .send({ bookingId: completedBooking.id, rating: 5 })
      .expect(409);

    // Non-owner cannot reply; owner can reply
    await request(app.getHttpServer())
      .patch(`/api/v1/owner/reviews/${revRes.body.id}/reply`)
      .set('Authorization', `Bearer ${otherOwnerToken}`)
      .send({ reply: 'Not my property' })
      .expect(403);

    const replyRes = await request(app.getHttpServer())
      .patch(`/api/v1/owner/reviews/${revRes.body.id}/reply`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reply: 'Thank you for staying with us!' })
      .expect(200);
    expect(replyRes.body.ownerReply).toBe('Thank you for staying with us!');

    // Aggregate present on property reviews & property list
    const listRev = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}/reviews`).expect(200);
    expect(listRev.body.reviewSummary).toMatchObject({ averageRating: 4, count: 1, label: 'Very good' });

    const propDetail = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}`).expect(200);
    expect(propDetail.body.reviewSummary).toMatchObject({ averageRating: 4, count: 1, label: 'Very good' });

    // Admin hides review -> omitted when 0 visible reviews remain
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/reviews/${revRes.body.id}/visibility`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isHidden: true, reason: 'Moderation test check' })
      .expect(200);

    const hiddenList = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}/reviews`).expect(200);
    expect(hiddenList.body.items.length).toBe(0);
    expect(hiddenList.body.reviewSummary).toBeUndefined();
  });

  it('handles wishlist, recently viewed, admin collections, and similar stays', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/wishlist/${propId}`)
      .set('Authorization', `Bearer ${guest1Token}`)
      .expect(201);

    const wish = await request(app.getHttpServer())
      .get('/api/v1/wishlist')
      .set('Authorization', `Bearer ${guest1Token}`)
      .expect(200);
    expect(wish.body.some((w: { propertyId: string }) => w.propertyId === propId)).toBe(true);

    await request(app.getHttpServer())
      .delete(`/api/v1/wishlist/${propId}`)
      .set('Authorization', `Bearer ${guest1Token}`)
      .expect(200);

    const rvPost = await request(app.getHttpServer()).post(`/api/v1/recently-viewed/${propId}`).expect(201);
    const gt = rvPost.body.guestToken as string;
    createdGuestTokens.push(gt);

    const rvList = await request(app.getHttpServer())
      .get('/api/v1/recently-viewed')
      .set('x-guest-token', gt)
      .expect(200);
    expect(rvList.body[0].propertyId).toBe(propId);

    const slug = `test-col-${Date.now()}`;
    const colRes = await request(app.getHttpServer())
      .post('/api/v1/admin/collections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ slug, title: 'Test Collection', subtitle: 'Curated' })
      .expect(201);
    createdCollectionIds.push(colRes.body.id as string);

    await request(app.getHttpServer())
      .put(`/api/v1/admin/collections/${colRes.body.id}/items`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ propertyIds: [propId] })
      .expect(200);

    const pubCol = await request(app.getHttpServer()).get(`/api/v1/collections/${slug}`).expect(200);
    expect(pubCol.body.items.length).toBe(1);

    const similar = await request(app.getHttpServer()).get(`/api/v1/properties/${propId}/similar`).expect(200);
    expect(Array.isArray(similar.body)).toBe(true);
  });
});
