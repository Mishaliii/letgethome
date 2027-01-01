import crypto from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { UserRole } from '@letgethome/types';
import { PrismaClient } from '../generated/prisma/client.js';
import { hashPassword, validatePasswordPolicy } from '../modules/auth/password-policy.js';
import { loadScriptEnv } from './script-env.util.js';

export const DEMO_DOMAIN = 'demo.letgethome.test';

async function main(): Promise<void> {
  loadScriptEnv();
  if (process.env.NODE_ENV === 'production') {
    throw new Error('pnpm demo:accounts is forbidden when NODE_ENV=production');
  }
  if (process.env.DEMO_ACCOUNTS?.trim().toLowerCase() !== 'true') {
    throw new Error('Set DEMO_ACCOUNTS=true to create or update demo accounts.');
  }

  const userPass = process.env.DEMO_USER_PASSWORD ?? '';
  const ownerPass = process.env.DEMO_OWNER_PASSWORD ?? '';
  const adminPass = process.env.DEMO_ADMIN_PASSWORD ?? '';
  if (!userPass || !ownerPass || !adminPass) {
    throw new Error('DEMO_USER_PASSWORD, DEMO_OWNER_PASSWORD, and DEMO_ADMIN_PASSWORD must all be set in env.');
  }

  validatePasswordPolicy(userPass, { role: UserRole.GUEST, email: `user1@${DEMO_DOMAIN}`, name: 'Demo User 1' });
  validatePasswordPolicy(ownerPass, { role: UserRole.OWNER, email: `owner1@${DEMO_DOMAIN}`, name: 'Demo Owner 1' });
  validatePasswordPolicy(adminPass, { role: UserRole.ADMIN, email: `admin1@${DEMO_DOMAIN}`, name: 'Demo Admin 1' });

  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL or DIRECT_URL is required.');

  const [userHash, ownerHash, adminHash] = await Promise.all([
    hashPassword(userPass),
    hashPassword(ownerPass),
    hashPassword(adminPass),
  ]);

  const pool = new pg.Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  const now = new Date();

  try {
    const demoUsers = [];
    for (let i = 1; i <= 3; i += 1) {
      const email = `user${i}@${DEMO_DOMAIN}`;
      const u = await prisma.user.upsert({
        where: { email },
        update: { name: `Demo User ${i}`, role: 'GUEST', passwordHash: userHash, isDemo: true, isActive: true, emailVerifiedAt: now, mustChangePassword: false },
        create: { email, name: `Demo User ${i}`, role: 'GUEST', passwordHash: userHash, isDemo: true, isActive: true, emailVerifiedAt: now, mustChangePassword: false, referralCode: `DMUSR${i}${crypto.randomBytes(2).toString('hex').toUpperCase()}` },
      });
      demoUsers.push(u);
    }

    const demoOwners = [];
    const ownerStatuses = ['APPROVED', 'APPROVED', 'PENDING'] as const;
    for (let i = 1; i <= 3; i += 1) {
      const email = `owner${i}@${DEMO_DOMAIN}`;
      const u = await prisma.user.upsert({
        where: { email },
        update: { name: `Demo Owner ${i}`, role: 'OWNER', passwordHash: ownerHash, isDemo: true, isActive: true, emailVerifiedAt: now, mustChangePassword: false },
        create: { email, name: `Demo Owner ${i}`, role: 'OWNER', passwordHash: ownerHash, isDemo: true, isActive: true, emailVerifiedAt: now, mustChangePassword: false, referralCode: `DMOWN${i}${crypto.randomBytes(2).toString('hex').toUpperCase()}` },
      });
      const profile = await prisma.ownerProfile.upsert({
        where: { userId: u.id },
        update: {
          businessName: `Demo Stays ${i}`,
          status: ownerStatuses[i - 1],
          rejectionReason: null,
          ...(ownerStatuses[i - 1] === 'APPROVED' ? { approvedAt: now } : { approvedAt: null, approvedBy: null }),
        },
        create: {
          userId: u.id,
          businessName: `Demo Stays ${i}`,
          status: ownerStatuses[i - 1],
          ...(ownerStatuses[i - 1] === 'APPROVED' ? { approvedAt: now } : {}),
        },
      });
      demoOwners.push(profile);
    }

    for (let i = 1; i <= 2; i += 1) {
      const email = `admin${i}@${DEMO_DOMAIN}`;
      await prisma.user.upsert({
        where: { email },
        update: { name: `Demo Admin ${i}`, role: 'ADMIN', passwordHash: adminHash, isDemo: true, isActive: true, emailVerifiedAt: now, mustChangePassword: false },
        create: { email, name: `Demo Admin ${i}`, role: 'ADMIN', passwordHash: adminHash, isDemo: true, isActive: true, emailVerifiedAt: now, mustChangePassword: false, referralCode: `DMADM${i}${crypto.randomBytes(2).toString('hex').toUpperCase()}` },
      });
    }

    // Owner 1: 1 live ACTIVE sample stay with 1 room and rate plans; Owner 2 stays at 0 properties
    const city = await prisma.city.findFirst({ orderBy: { name: 'asc' }, include: { areas: { take: 1 } } });
    if (!city || city.areas.length === 0) {
      throw new Error('Seed at least one city and area first (pnpm db:seed).');
    }

    const sampleProp = await prisma.property.upsert({
      where: { referenceCode: 'LGH-DEMO-001' },
      update: { ownerId: demoOwners[0].id, status: 'ACTIVE', verified: true, name: 'Demo Backwater Cottage' },
      create: {
        referenceCode: 'LGH-DEMO-001',
        ownerId: demoOwners[0].id,
        cityId: city.id,
        areaId: city.areas[0].id,
        name: 'Demo Backwater Cottage',
        type: 'HOMESTAY',
        status: 'ACTIVE',
        verified: true,
        addressLine: 'Marine Drive Demo Lane, Kochi',
        lat: 9.967,
        lng: 76.278,
        description: 'Sample approved stay linked to demo owner1 for local walkthroughs.',
        bedrooms: 1,
        bathrooms: 1,
        areaSqft: 520,
      },
    });

    await prisma.propertyPhoto.deleteMany({ where: { propertyId: sampleProp.id } });
    await prisma.propertyPhoto.create({
      data: {
        propertyId: sampleProp.id,
        storageKey: 'demo/stay-lgh-koc-001-1.webp',
        url: '/demo/stay-lgh-koc-001-1.webp',
        isCover: true,
        sortOrder: 0,
      },
    });

    let room = await prisma.room.findFirst({ where: { propertyId: sampleProp.id } });
    if (!room) {
      room = await prisma.room.create({
        data: {
          propertyId: sampleProp.id,
          name: 'Deluxe Cottage Room',
          roomType: 'DELUXE',
          maxGuests: 2,
          bedSummary: '1 queen bed',
          bathSummary: '1 attached bathroom',
          bathroomCount: 1,
        },
      });
    }
    const existingHourly = await prisma.ratePlan.findFirst({ where: { roomId: room.id, type: 'HOURLY' } });
    const hourlyPlan = existingHourly ?? (await prisma.ratePlan.create({
      data: { roomId: room.id, type: 'HOURLY', slotHours: 3, pricePaise: 79900, activeDays: [0, 1, 2, 3, 4, 5, 6] },
    }));
    if (!(await prisma.ratePlan.findFirst({ where: { roomId: room.id, type: 'DAILY' } }))) {
      await prisma.ratePlan.create({
        data: { roomId: room.id, type: 'DAILY', pricePaise: 249900, activeDays: [0, 1, 2, 3, 4, 5, 6] },
      });
    }

    // Owner 2 must have 0 stays
    await prisma.property.deleteMany({ where: { ownerId: demoOwners[1].id } });

    // User 1: 1 COMPLETED booking so a review can be written
    const startAt = new Date(Date.now() - 3 * 86_400_000);
    const endAt = new Date(startAt.getTime() + 3 * 3_600_000);
    const bufferEndAt = new Date(endAt.getTime() + 3_600_000);
    await prisma.booking.upsert({
      where: { referenceCode: 'BK-DEMO-REV1' },
      update: { guestId: demoUsers[0].id, roomId: room.id, ratePlanId: hourlyPlan.id, status: 'COMPLETED' },
      create: {
        referenceCode: 'BK-DEMO-REV1',
        guestId: demoUsers[0].id,
        roomId: room.id,
        ratePlanId: hourlyPlan.id,
        bookingType: 'HOURLY',
        startAt,
        endAt,
        bufferEndAt,
        baseAmountPaise: 79900,
        gstPaise: 9588,
        discountPaise: 0,
        walletUsedPaise: 0,
        totalAmountPaise: 89488,
        commissionPaise: 11985,
        status: 'COMPLETED',
      },
    });

    console.log('Demo accounts synced cleanly: 3 users, 3 owners, 2 admins on demo.letgethome.test (passwords read from env, not logged).');
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

void main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
