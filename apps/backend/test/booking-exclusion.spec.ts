import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

describe('PostgreSQL booking exclusion constraint (23P01)', () => {
  let pool: pg.Pool;
  let prisma: PrismaClient;
  let guestId: string;
  let roomId: string;
  let ratePlanId: string;
  const createdIds: string[] = [];

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL must be set to run DB exclusion tests');
    }
    pool = new pg.Pool({ connectionString });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    await prisma.$connect();

    const guest = await prisma.user.upsert({
      where: { email: 'exclusion-test-guest@letgethome.com' },
      update: {},
      create: {
        email: 'exclusion-test-guest@letgethome.com',
        name: 'Exclusion Test Guest',
        role: 'GUEST',
        referralCode: 'TESTEXCL01',
      },
    });
    guestId = guest.id;

    const ratePlan = await prisma.ratePlan.findFirstOrThrow({
      where: { type: 'HOURLY', isActive: true },
    });
    roomId = ratePlan.roomId;
    ratePlanId = ratePlan.id;
  });

  afterAll(async () => {
    if (createdIds.length > 0) {
      await prisma.booking.deleteMany({ where: { id: { in: createdIds } } });
    }
    await prisma.$disconnect();
    await pool.end();
  });

  it('rejects overlapping HELD/CONFIRMED bookings on the same room with SQLSTATE 23P01', async () => {
    const startA = new Date('2027-01-15T10:00:00.000Z');
    const endA = new Date('2027-01-15T13:00:00.000Z');
    const bufferEndA = new Date('2027-01-15T14:00:00.000Z');

    const first = await prisma.booking.create({
      data: {
        referenceCode: `LGH-TEST-${Date.now()}-A`,
        guestId,
        roomId,
        ratePlanId,
        bookingType: 'HOURLY',
        status: 'HELD',
        startAt: startA,
        endAt: endA,
        bufferEndAt: bufferEndA,
        baseAmountPaise: 59900,
        gstPaise: 7188,
        totalAmountPaise: 67088,
        commissionPaise: 8985,
      },
    });
    createdIds.push(first.id);

    // Overlapping inside cleaning buffer [13:30, 17:30) must fail with 23P01
    let caughtError: unknown;
    try {
      const overlap = await prisma.booking.create({
        data: {
          referenceCode: `LGH-TEST-${Date.now()}-B`,
          guestId,
          roomId,
          ratePlanId,
          bookingType: 'HOURLY',
          status: 'CONFIRMED',
          startAt: new Date('2027-01-15T13:30:00.000Z'),
          endAt: new Date('2027-01-15T16:30:00.000Z'),
          bufferEndAt: new Date('2027-01-15T17:30:00.000Z'),
          baseAmountPaise: 59900,
          gstPaise: 7188,
          totalAmountPaise: 67088,
          commissionPaise: 8985,
        },
      });
      createdIds.push(overlap.id);
    } catch (err) {
      caughtError = err;
    }

    expect(caughtError).toBeDefined();
    expect(String(caughtError)).toMatch(/23P01|bookings_no_overlap_excl/i);

    // Non-overlapping slot starting exactly at bufferEndA [14:00, 18:00) must succeed
    const adjacent = await prisma.booking.create({
      data: {
        referenceCode: `LGH-TEST-${Date.now()}-C`,
        guestId,
        roomId,
        ratePlanId,
        bookingType: 'HOURLY',
        status: 'HELD',
        startAt: bufferEndA,
        endAt: new Date('2027-01-15T17:00:00.000Z'),
        bufferEndAt: new Date('2027-01-15T18:00:00.000Z'),
        baseAmountPaise: 59900,
        gstPaise: 7188,
        totalAmountPaise: 67088,
        commissionPaise: 8985,
      },
    });
    createdIds.push(adjacent.id);
    expect(adjacent.id).toBeDefined();
  });
});
