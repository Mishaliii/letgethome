import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('Availability & Search (S04)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let guestId: string;
  let propId: string;
  let roomIds: string[] = [];
  let hourlyPlanIds: string[] = [];
  const createdBookingIds: string[] = [];
  const createdBlockIds: string[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const guest = await prisma.client.user.upsert({
      where: { email: 'search-test-guest@letgethome.com' },
      update: {},
      create: {
        email: 'search-test-guest@letgethome.com',
        name: 'Search Test Guest',
        role: 'GUEST',
        referralCode: 'SEARCHTST01',
      },
    });
    guestId = guest.id;

    const prop = await prisma.client.property.findUniqueOrThrow({
      where: { referenceCode: 'LGH-KOC-002' },
      include: {
        rooms: { where: { isActive: true }, include: { ratePlans: { where: { type: 'HOURLY', slotHours: 3 } } } },
      },
    });
    propId = prop.id;
    roomIds = prop.rooms.map((r) => r.id);
    hourlyPlanIds = prop.rooms.map((r) => r.ratePlans[0].id);
  });

  afterAll(async () => {
    if (createdBookingIds.length > 0) {
      await prisma.client.booking.deleteMany({ where: { id: { in: createdBookingIds } } });
    }
    if (createdBlockIds.length > 0) {
      await prisma.client.roomBlock.deleteMany({ where: { id: { in: createdBlockIds } } });
    }
    await app.close();
  });

  it('handles hourly, back-to-back buffer, daily, overnight midnight-crossing, blocks, and expired holds', async () => {
    // 1. Create CONFIRMED hourly booking on room 0: 10:00 -> 13:00 IST (buffer -> 14:00 IST)
    const b1 = await prisma.client.booking.create({
      data: {
        referenceCode: `LGH-S04-${Date.now()}-1`,
        guestId,
        roomId: roomIds[0],
        ratePlanId: hourlyPlanIds[0],
        bookingType: 'HOURLY',
        status: 'CONFIRMED',
        startAt: new Date('2027-03-10T10:00:00+05:30'),
        endAt: new Date('2027-03-10T13:00:00+05:30'),
        bufferEndAt: new Date('2027-03-10T14:00:00+05:30'),
        baseAmountPaise: 99900,
        gstPaise: 11988,
        totalAmountPaise: 111888,
        commissionPaise: 14985,
      },
    });
    createdBookingIds.push(b1.id);

    // Expired HELD booking on room 1 must NOT block availability
    const bExpired = await prisma.client.booking.create({
      data: {
        referenceCode: `LGH-S04-${Date.now()}-EXP`,
        guestId,
        roomId: roomIds[1],
        ratePlanId: hourlyPlanIds[1],
        bookingType: 'HOURLY',
        status: 'HELD',
        holdExpiresAt: new Date(Date.now() - 60_000),
        startAt: new Date('2027-03-10T10:00:00+05:30'),
        endAt: new Date('2027-03-10T13:00:00+05:30'),
        bufferEndAt: new Date('2027-03-10T14:00:00+05:30'),
        baseAmountPaise: 99900,
        gstPaise: 11988,
        totalAmountPaise: 111888,
        commissionPaise: 14985,
      },
    });
    createdBookingIds.push(bExpired.id);

    // Inside cleaning buffer (13:30 IST): room 0 excluded, room 1 available
    const bufRes = await request(app.getHttpServer())
      .get('/api/v1/properties/LGH-KOC-002/availability')
      .query({ type: 'HOURLY', startAt: '2027-03-10T13:30:00+05:30', hours: 3 })
      .expect(200);
    expect(bufRes.body.availableRooms.map((r: { roomId: string }) => r.roomId)).toEqual([roomIds[1]]);

    // Exact back-to-back at 14:00 IST: both rooms available
    const backRes = await request(app.getHttpServer())
      .get('/api/v1/properties/LGH-KOC-002/availability')
      .query({ type: 'HOURLY', startAt: '2027-03-10T14:00:00+05:30', hours: 3 })
      .expect(200);
    expect(backRes.body.availableRooms.length).toBe(2);

    // 2. Overnight booking crossing midnight on room 0: 15 Mar 20:00 -> 16 Mar 08:00 (buffer -> 09:00)
    const bNight = await prisma.client.booking.create({
      data: {
        referenceCode: `LGH-S04-${Date.now()}-NIGHT`,
        guestId,
        roomId: roomIds[0],
        ratePlanId: hourlyPlanIds[0],
        bookingType: 'HOURLY',
        status: 'CONFIRMED',
        startAt: new Date('2027-03-15T20:00:00+05:30'),
        endAt: new Date('2027-03-16T08:00:00+05:30'),
        bufferEndAt: new Date('2027-03-16T09:00:00+05:30'),
        baseAmountPaise: 239760,
        gstPaise: 28771,
        totalAmountPaise: 268531,
        commissionPaise: 35964,
      },
    });
    createdBookingIds.push(bNight.id);

    // Daily check-in 15 Mar 12:00 -> 16 Mar 11:00 blocked on room 0
    const dailyRes = await request(app.getHttpServer())
      .get('/api/v1/properties/LGH-KOC-002/availability')
      .query({ type: 'DAILY', checkInDate: '2027-03-15', checkOutDate: '2027-03-16' })
      .expect(200);
    expect(dailyRes.body.availableRooms.map((r: { roomId: string }) => r.roomId)).toEqual([roomIds[1]]);

    // Morning 08:30 IST on 16 Mar blocked on room 0, but 09:00 IST allowed
    const mornBlocked = await request(app.getHttpServer())
      .get('/api/v1/properties/LGH-KOC-002/availability')
      .query({ type: 'HOURLY', startAt: '2027-03-16T08:30:00+05:30', hours: 3 })
      .expect(200);
    expect(mornBlocked.body.availableRooms.map((r: { roomId: string }) => r.roomId)).toEqual([roomIds[1]]);

    const mornFree = await request(app.getHttpServer())
      .get('/api/v1/properties/LGH-KOC-002/availability')
      .query({ type: 'HOURLY', startAt: '2027-03-16T09:00:00+05:30', hours: 3 })
      .expect(200);
    expect(mornFree.body.availableRooms.length).toBe(2);

    // 3. Owner RoomBlock on room 1 blocks search/availability
    const block = await prisma.client.roomBlock.create({
      data: {
        roomId: roomIds[1],
        startAt: new Date('2027-03-20T10:00:00+05:30'),
        endAt: new Date('2027-03-20T18:00:00+05:30'),
        reason: 'Maintenance',
        createdBy: guestId,
      },
    });
    createdBlockIds.push(block.id);

    const blockRes = await request(app.getHttpServer())
      .get(`/api/v1/properties/${propId}/availability`)
      .query({ type: 'HOURLY', startAt: '2027-03-20T11:00:00+05:30', hours: 3 })
      .expect(200);
    expect(blockRes.body.availableRooms.map((r: { roomId: string }) => r.roomId)).toEqual([roomIds[0]]);
  });

  it('filters, sorts, paginates, computes Haversine near-me distances, and autocompletes', async () => {
    // Filter by city, verifiedOnly, propertyType
    const filterRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .query({ q: 'kochi', verifiedOnly: 'true', propertyType: 'VILLA' })
      .expect(200);
    expect(filterRes.body.items.length).toBeGreaterThanOrEqual(1);
    expect(filterRes.body.items[0].referenceCode).toBe('LGH-KOC-002');

    // Price sort & pagination
    const priceAsc = await request(app.getHttpServer())
      .get('/api/v1/search')
      .query({ type: 'HOURLY', sort: 'price_asc', page: 1, limit: 2 })
      .expect(200);
    expect(priceAsc.body.items.length).toBe(2);
    expect(priceAsc.body.total).toBeGreaterThanOrEqual(6);
    expect(priceAsc.body.items[0].minHourlyPaise).toBeLessThanOrEqual(priceAsc.body.items[1].minHourlyPaise);

    // Collection filter
    const colRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .query({ collection: 'trending' })
      .expect(200);
    expect(colRes.body.items.length).toBeGreaterThanOrEqual(1);

    // Near me (Kochi Marine Drive coords: 9.9784, 76.2764)
    const nearRes = await request(app.getHttpServer())
      .get('/api/v1/search')
      .query({ lat: 9.9784, lng: 76.2764, radiusKm: 30, sort: 'nearest' })
      .expect(200);
    expect(nearRes.body.items.length).toBeGreaterThanOrEqual(2);
    expect(nearRes.body.items[0].referenceCode).toBe('LGH-KOC-001');
    expect(nearRes.body.items[0].distanceKm).toBe(0);
    expect(nearRes.body.items[1].distanceKm).toBeGreaterThan(0);

    // Autocomplete
    const autoRes = await request(app.getHttpServer())
      .get('/api/v1/search/autocomplete')
      .query({ q: 'koc' })
      .expect(200);
    expect(autoRes.body.cities.some((c: { slug: string }) => c.slug === 'kochi')).toBe(true);
  });
});
