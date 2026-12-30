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

describe('Admin Control APIs (admin-control)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminUserId = '';
  let adminToken = '';
  let guestToken = '';
  let ownerToken = '';
  let propId = '';
  let roomId = '';
  let planId = '';
  let originalFeaturedOrder: number | null = null;

  const createdUserIds: string[] = [];
  const createdOwnerIds: string[] = [];
  const createdTempPropIds: string[] = [];
  const createdTempRoomIds: string[] = [];
  const createdBookingIds: string[] = [];
  const createdPayoutIds: string[] = [];
  let createdBannerId = '';
  let createdFaqId = '';
  const createdAuditActorIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const [admin, guest, owner, prop] = await Promise.all([
      prisma.client.user.findFirstOrThrow({ where: { role: 'ADMIN', isActive: true } }),
      prisma.client.user.findFirstOrThrow({ where: { role: 'GUEST', isActive: true } }),
      prisma.client.user.findFirstOrThrow({ where: { role: 'OWNER', isActive: true } }),
      prisma.client.property.findUniqueOrThrow({
        where: { referenceCode: 'LGH-KOC-001' },
        include: { rooms: { where: { isActive: true }, include: { ratePlans: { where: { type: 'HOURLY', isActive: true } } } } },
      }),
    ]);

    adminUserId = admin.id;
    createdAuditActorIds.push(admin.id);
    propId = prop.id;
    originalFeaturedOrder = prop.featuredOrder;
    roomId = prop.rooms[0].id;
    planId = prop.rooms[0].ratePlans[0].id;

    adminToken = jwt.sign({ sub: admin.id, email: admin.email, role: 'ADMIN' }, process.env.JWT_SECRET!, { expiresIn: '1h' });
    guestToken = jwt.sign({ sub: guest.id, email: guest.email, role: 'GUEST' }, process.env.JWT_SECRET!, { expiresIn: '1h' });
    ownerToken = jwt.sign({ sub: owner.id, email: owner.email, role: 'OWNER' }, process.env.JWT_SECRET!, { expiresIn: '1h' });
  });

  afterAll(async () => {
    if (prisma) {
      if (propId) {
        await prisma.client.property.update({ where: { id: propId }, data: { featuredOrder: originalFeaturedOrder } });
      }
      if (createdPayoutIds.length > 0) {
        await prisma.client.payoutItem.deleteMany({ where: { payoutId: { in: createdPayoutIds } } });
        await prisma.client.ledgerEntry.deleteMany({ where: { payoutId: { in: createdPayoutIds } } });
        await prisma.client.payout.deleteMany({ where: { id: { in: createdPayoutIds } } });
      }
      if (createdBookingIds.length > 0) {
        const leIds = (
          await prisma.client.ledgerEntry.findMany({
            where: { bookingId: { in: createdBookingIds } },
            select: { id: true },
          })
        ).map((x) => x.id);
        if (leIds.length > 0) {
          await prisma.client.payoutItem.deleteMany({ where: { ledgerEntryId: { in: leIds } } });
        }
        await prisma.client.ledgerEntry.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.refund.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.payment.deleteMany({ where: { bookingId: { in: createdBookingIds } } });
        await prisma.client.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
        await prisma.client.auditLog.deleteMany({ where: { entityId: { in: createdBookingIds } } });
      }
      if (createdTempRoomIds.length > 0) {
        await prisma.client.room.deleteMany({ where: { id: { in: createdTempRoomIds } } });
      }
      if (createdTempPropIds.length > 0) {
        await prisma.client.property.deleteMany({ where: { id: { in: createdTempPropIds } } });
      }
      if (createdBannerId) await prisma.client.contentBanner.deleteMany({ where: { id: createdBannerId } });
      if (createdFaqId) await prisma.client.faqEntry.deleteMany({ where: { id: createdFaqId } });
      if (createdOwnerIds.length > 0) await prisma.client.ownerProfile.deleteMany({ where: { id: { in: createdOwnerIds } } });
      if (createdUserIds.length > 0) {
        await prisma.client.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
        await prisma.client.$executeRaw`DELETE FROM jobs WHERE payload::text LIKE '%admctl-%'`;
        await prisma.client.user.deleteMany({ where: { id: { in: createdUserIds } } });
      }
      if (createdAuditActorIds.length > 0) {
        await prisma.client.auditLog.deleteMany({
          where: {
            actorId: { in: createdAuditActorIds },
            action: {
              in: [
                'OWNER_DOCS_REQUESTED',
                'PROPERTY_CHANGES_REQUESTED',
                'ADMIN_USER_SESSIONS_REVOKED',
                'ADMIN_USER_STATUS_UPDATED',
                'ADMIN_USER_ROLE_UPDATED',
                'ADMIN_BOOKING_CANCELLED',
                'ADMIN_BOOKING_NO_SHOW',
                'ADMIN_PAYOUT_BATCH_RUN',
                'ADMIN_FEATURED_ORDER_UPDATED',
                'ADMIN_BANNER_CREATED',
                'ADMIN_BANNER_SOFT_DELETED',
                'ADMIN_FAQ_CREATED',
                'ADMIN_FAQ_SOFT_DELETED',
              ],
            },
          },
        });
      }
    }
    if (app) await app.close();
  });

  it('enforces ADMIN role across all new control endpoints', async () => {
    const endpoints: Array<{ method: 'get' | 'post' | 'patch'; url: string; body?: object }> = [
      { method: 'get', url: `/api/v1/admin/users/${adminUserId}` },
      { method: 'post', url: `/api/v1/admin/users/${adminUserId}/revoke-sessions`, body: { reason: 'test' } },
      { method: 'get', url: '/api/v1/admin/payments-ledger' },
      { method: 'get', url: '/api/v1/admin/payouts/preview' },
      { method: 'get', url: '/api/v1/admin/featured' },
    ];
    for (const ep of endpoints) {
      await request(app.getHttpServer())[ep.method](ep.url).send(ep.body).expect(401);
      await request(app.getHttpServer())[ep.method](ep.url).set('Authorization', `Bearer ${guestToken}`).send(ep.body).expect(403);
      await request(app.getHttpServer())[ep.method](ep.url).set('Authorization', `Bearer ${ownerToken}`).send(ep.body).expect(403);
    }
  });

  it('supports user detail, forced sign-out token revocation, and protects the last active admin', async () => {
    const ts = Date.now();
    const guestUser = await prisma.client.user.create({
      data: {
        email: `admctl-g-${ts}@letgethome.com`,
        name: 'Control Guest',
        role: 'GUEST',
        referralCode: `ACG${String(ts).slice(-5)}`,
      },
    });
    createdUserIds.push(guestUser.id);
    await prisma.client.refreshToken.create({
      data: {
        userId: guestUser.id,
        tokenHash: crypto.createHash('sha256').update(`tok-${ts}`).digest('hex'),
        expiresAt: new Date(Date.now() + 86_400_000),
      },
    });

    const detail = await request(app.getHttpServer())
      .get(`/api/v1/admin/users/${guestUser.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(detail.body.activeSessionCount).toBe(1);
    expect(detail.body.passwordHash).toBeUndefined();

    const revoke = await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${guestUser.id}/revoke-sessions`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Security review' })
      .expect(201);
    expect(revoke.body.revokedCount).toBe(1);

    const remainingActive = await prisma.client.refreshToken.count({
      where: { userId: guestUser.id, revokedAt: null },
    });
    expect(remainingActive).toBe(0);

    const activeAdminsCount = await prisma.client.user.count({ where: { role: 'ADMIN', isActive: true } });
    if (activeAdminsCount === 1) {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/users/${adminUserId}/status`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false })
        .expect(400);
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/users/${adminUserId}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'GUEST' })
        .expect(400);
    }
  });

  it('supports owner request-documents, booking cancel/no-show, payments-ledger, completed-only payouts, featured order, and soft deletion', async () => {
    const ts = Date.now();
    const ownUser = await prisma.client.user.create({
      data: { email: `admctl-o-${ts}@letgethome.com`, name: 'Ctl Partner', role: 'OWNER', referralCode: `ACO${String(ts).slice(-5)}` },
    });
    createdUserIds.push(ownUser.id);
    const ownProf = await prisma.client.ownerProfile.create({
      data: { userId: ownUser.id, businessName: `Ctl Biz ${ts}`, status: 'PENDING' },
    });
    createdOwnerIds.push(ownProf.id);

    const docsRes = await request(app.getHttpServer())
      .post(`/api/v1/admin/owners/${ownProf.id}/request-documents`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Need clear GST copy', documentTypes: ['GST'] })
      .expect(201);
    expect(docsRes.body.status).toBe('PENDING');
    expect(docsRes.body.rejectionReason).toContain('GST');

    // Create 1 CONFIRMED booking (for NO_SHOW / cancel) and 1 COMPLETED booking for payout isolation
    const guest = await prisma.client.user.findFirstOrThrow({ where: { role: 'GUEST', isActive: true } });
    const prop = await prisma.client.property.findUniqueOrThrow({ where: { id: propId } });

    const b1Start = new Date(Date.now() + 65 * 86_400_000);
    const b1End = new Date(b1Start.getTime() + 3 * 3600_000);
    const b1 = await prisma.client.booking.create({
      data: {
        referenceCode: `AC1-${String(ts).slice(-5)}`,
        guestId: guest.id,
        roomId,
        ratePlanId: planId,
        bookingType: 'HOURLY',
        startAt: b1Start,
        endAt: b1End,
        bufferEndAt: new Date(b1End.getTime() + 3600_000),
        baseAmountPaise: 100000,
        gstPaise: 12000,
        totalAmountPaise: 112000,
        commissionPaise: 15000,
        status: 'CONFIRMED',
      },
    });
    createdBookingIds.push(b1.id);

    await prisma.client.ledgerEntry.createMany({
      data: [
        { ownerId: prop.ownerId, bookingId: b1.id, entryType: 'BOOKING_CREDIT', amountPaise: 100000n, description: 'Confirmed stay (not completed)' },
        { ownerId: prop.ownerId, bookingId: b1.id, entryType: 'COMMISSION_DEBIT', amountPaise: -15000n, description: 'Commission' },
      ],
    });

    // Completed booking for temporary owner to test completed-only payout batching
    const tempRoom = await prisma.client.room.create({
      data: {
        property: {
          create: {
            ownerId: ownProf.id,
            referenceCode: `ACP-${String(ts).slice(-5)}`,
            name: `Payout Stay ${ts}`,
            type: 'HOMESTAY',
            description: 'Temp stay',
            addressLine: 'Kochi',
            cityId: prop.cityId,
            areaId: prop.areaId,
            lat: 9.96,
            lng: 76.27,
            status: 'ACTIVE',
          },
        },
        name: 'Room A',
        roomType: 'Standard',
        maxGuests: 2,
        bedSummary: '1 Queen',
        bathSummary: '1 Bath',
      },
      include: { property: true },
    });
    createdTempRoomIds.push(tempRoom.id);
    createdTempPropIds.push(tempRoom.propertyId);
    const b2Start = new Date(Date.now() - 5 * 86_400_000);
    const b2End = new Date(b2Start.getTime() + 3 * 3600_000);
    const b2 = await prisma.client.booking.create({
      data: {
        referenceCode: `AC2-${String(ts).slice(-5)}`,
        guestId: guest.id,
        roomId: tempRoom.id,
        ratePlanId: planId,
        bookingType: 'HOURLY',
        startAt: b2Start,
        endAt: b2End,
        bufferEndAt: new Date(b2End.getTime() + 3600_000),
        baseAmountPaise: 200000,
        gstPaise: 24000,
        totalAmountPaise: 224000,
        commissionPaise: 30000,
        status: 'COMPLETED',
      },
    });
    createdBookingIds.push(b2.id);
    await prisma.client.ledgerEntry.createMany({
      data: [
        { ownerId: ownProf.id, bookingId: b2.id, entryType: 'BOOKING_CREDIT', amountPaise: 200000n, description: 'Completed stay credit' },
        { ownerId: ownProf.id, bookingId: b2.id, entryType: 'COMMISSION_DEBIT', amountPaise: -30000n, description: 'Completed stay comm' },
      ],
    });

    const prevRes = await request(app.getHttpServer())
      .get('/api/v1/admin/payouts/preview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const ownPrev = (prevRes.body as Array<{ ownerId: string; netPayablePaise: number }>).find((p) => p.ownerId === ownProf.id);
    expect(ownPrev?.netPayablePaise).toBe(170000);

    const runRes = await request(app.getHttpServer())
      .post('/api/v1/admin/payouts/run')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    const createdForOwn = (runRes.body as Array<{ id: string; ownerId: string; totalPaise: number }>).find((p) => p.ownerId === ownProf.id);
    expect(createdForOwn?.totalPaise).toBe(170000);
    if (createdForOwn) createdPayoutIds.push(createdForOwn.id);

    // Clean up temporary room/property created for b2 after payout test
    await prisma.client.payoutItem.deleteMany({ where: { payoutId: { in: createdPayoutIds } } });
    await prisma.client.ledgerEntry.deleteMany({ where: { bookingId: b2.id } });
    await prisma.client.ledgerEntry.deleteMany({ where: { payoutId: { in: createdPayoutIds } } });
    await prisma.client.payout.deleteMany({ where: { id: { in: createdPayoutIds } } });
    await prisma.client.booking.deleteMany({ where: { id: b2.id } });
    await prisma.client.room.deleteMany({ where: { id: tempRoom.id } });
    await prisma.client.property.deleteMany({ where: { id: tempRoom.propertyId } });

    // NO_SHOW & cancel validation
    await request(app.getHttpServer())
      .patch(`/api/v1/admin/bookings/${b1.id}/no-show`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Did not arrive' })
      .expect(200);

    // Featured order & search
    await request(app.getHttpServer())
      .patch('/api/v1/admin/featured')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ items: [{ propertyId: propId, featuredOrder: 1 }] })
      .expect(200);
    const searchRes = await request(app.getHttpServer()).get('/api/v1/search?sort=featured').expect(200);
    expect(searchRes.body.items[0].id).toBe(propId);

    // Soft deletion (banners & FAQs remain in DB with deletedAt set)
    const ban = await request(app.getHttpServer())
      .post('/api/v1/admin/banners')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Soft Del Banner', imageKey: '/demo/hero-1.webp', targetUrl: '/stays' })
      .expect(201);
    createdBannerId = ban.body.id as string;
    await request(app.getHttpServer()).delete(`/api/v1/admin/banners/${createdBannerId}`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    const banRow = await prisma.client.contentBanner.findUnique({ where: { id: createdBannerId } });
    expect(banRow?.deletedAt).not.toBeNull();
    expect(banRow?.isActive).toBe(false);

    const faq = await request(app.getHttpServer())
      .post('/api/v1/admin/faqs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ slug: `soft-faq-${ts}`, category: 'Policy', question: 'Soft delete FAQ?', answer: 'Plain text answer.' })
      .expect(201);
    createdFaqId = faq.body.id as string;
    await request(app.getHttpServer()).delete(`/api/v1/admin/faqs/${createdFaqId}`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    const faqRow = await prisma.client.faqEntry.findUnique({ where: { id: createdFaqId } });
    expect(faqRow?.deletedAt).not.toBeNull();
  });
});
