import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  AMENITIES_SEED,
  CITIES_SEED,
  COLLECTIONS_SEED,
  FAQS_SEED,
  PROPERTIES_SEED,
  SAMPLE_COUPONS_SEED,
  SETTINGS_SEED,
} from './seed-data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const SAMPLE_REVIEWS = [
  { propRef: 'LGH-KOC-001', guestIdx: 0, rating: 5, comment: 'Spotless room and quick check-in right next to Marine Drive.' },
  { propRef: 'LGH-KOC-001', guestIdx: 1, rating: 4, comment: 'Fast Wi-Fi and great desk setup for a 6-hour work layover.' },
  { propRef: 'LGH-KOC-002', guestIdx: 0, rating: 5, comment: 'Loved the shaded courtyard pool and quiet Fort Kochi street.' },
  { propRef: 'LGH-KOC-002', guestIdx: 2, rating: 5, comment: 'Spacious villa suite, very clean, and calm atmosphere.' },
  { propRef: 'LGH-KOC-002', guestIdx: 1, rating: 4, comment: 'Easy check-in and walkable to Princess Street cafes.' },
  { propRef: 'LGH-TRV-001', guestIdx: 1, rating: 5, comment: 'Steps from Kovalam Lighthouse Beach, ideal for a short coastal break.' },
  { propRef: 'LGH-TRV-001', guestIdx: 2, rating: 4, comment: 'Clean AC room and friendly host at reception.' },
  { propRef: 'LGH-KLM-001', guestIdx: 0, rating: 5, comment: 'Peaceful lake view balcony right on Ashtamudi backwaters.' },
  { propRef: 'LGH-KLM-001', guestIdx: 2, rating: 5, comment: 'Warm homestay hospitality and serene evening breeze.' },
];

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    await prisma.user.upsert({
      where: { email: 'admin@letgethome.com' },
      update: {},
      create: { email: 'admin@letgethome.com', name: 'Let Get Home Admin', role: 'ADMIN', referralCode: 'LGHADMIN' },
    });

    const owners = [];
    for (const [idx, email] of ['owner1@letgethome.com', 'owner2@letgethome.com'].entries()) {
      const user = await prisma.user.upsert({
        where: { email },
        update: {},
        create: { email, name: `Kerala Owner ${idx + 1}`, role: 'OWNER', referralCode: `LGHOWN0${idx + 1}` },
      });
      const owner = await prisma.ownerProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, businessName: `Malabar Stays ${idx + 1}`, status: 'APPROVED' },
      });
      owners.push(owner);
    }

    const guests = [];
    for (const [idx, name] of ['Ananya Menon', 'Rohan Nair', 'Meera Pillai'].entries()) {
      const guest = await prisma.user.upsert({
        where: { email: `guest${idx + 1}@letgethome.com` },
        update: { name },
        create: { email: `guest${idx + 1}@letgethome.com`, name, role: 'GUEST', referralCode: `LGHGST0${idx + 1}` },
      });
      guests.push(guest);
    }

    const amenityMap = new Map<string, string>();
    for (const a of AMENITIES_SEED) {
      const row = await prisma.amenity.upsert({
        where: { code: a.code },
        update: { label: a.label, icon: a.icon },
        create: a,
      });
      amenityMap.set(a.code, row.id);
    }

    const cityAreaMap = new Map<string, { cityId: string; areaId: string }>();
    for (const c of CITIES_SEED) {
      const city = await prisma.city.upsert({ where: { slug: c.slug }, update: {}, create: { name: c.name, slug: c.slug } });
      const area = await prisma.area.upsert({
        where: { cityId_slug: { cityId: city.id, slug: c.areaSlug } },
        update: {},
        create: { cityId: city.id, name: c.areaName, slug: c.areaSlug },
      });
      cityAreaMap.set(c.slug, { cityId: city.id, areaId: area.id });
    }

    const propMap = new Map<string, { id: string; roomId: string; ratePlanId: string }>();
    for (const p of PROPERTIES_SEED) {
      const loc = cityAreaMap.get(p.citySlug)!;
      let prop = await prisma.property.findUnique({
        where: { referenceCode: p.ref },
        include: { rooms: { include: { ratePlans: true }, orderBy: { createdAt: 'asc' } } },
      });

      const slug = p.ref.toLowerCase();
      const photoUrls = [
        `/demo/stay-${slug}-1.webp`,
        `/demo/stay-${slug}-2.webp`,
        `/demo/stay-${slug}-3.webp`,
      ];

      if (!prop) {
        prop = await prisma.property.create({
          data: {
            ownerId: owners[p.ownerIdx].id,
            referenceCode: p.ref,
            name: p.name,
            type: p.type,
            description: p.description,
            addressLine: p.address,
            cityId: loc.cityId,
            areaId: loc.areaId,
            lat: p.lat,
            lng: p.lng,
            status: 'ACTIVE',
            verified: p.verified,
            checkinTime: p.checkinTime,
            checkoutTime: p.checkoutTime,
            houseRules: p.houseRules,
            photos: {
              create: photoUrls.map((url, idx) => ({
                storageKey: `seed/${p.ref}-${idx + 1}.webp`,
                url,
                isCover: idx === 0,
                sortOrder: idx,
              })),
            },
          },
          include: { rooms: { include: { ratePlans: true } } },
        });
      } else {
        await prisma.property.update({
          where: { id: prop.id },
          data: {
            name: p.name,
            type: p.type,
            description: p.description,
            checkinTime: p.checkinTime,
            checkoutTime: p.checkoutTime,
            houseRules: p.houseRules,
            verified: p.verified,
            status: 'ACTIVE',
          },
        });
        await prisma.propertyPhoto.deleteMany({
          where: { propertyId: prop.id, storageKey: { startsWith: 'seed/' } },
        });
        await prisma.propertyPhoto.createMany({
          data: photoUrls.map((url, idx) => ({
            propertyId: prop.id,
            storageKey: `seed/${p.ref}-${idx + 1}.webp`,
            url,
            isCover: idx === 0,
            sortOrder: idx,
          })),
        });
      }

      for (const code of p.amenities) {
        const amenityId = amenityMap.get(code)!;
        await prisma.propertyAmenity.upsert({
          where: { propertyId_amenityId: { propertyId: prop.id, amenityId } },
          update: {},
          create: { propertyId: prop.id, amenityId },
        });
      }

      const roomSpecs = [
        { name: 'Standard Room', roomType: 'Standard', maxGuests: 2, bedSummary: '1 queen bed', mult: 1 },
        { name: 'Deluxe Suite', roomType: 'Deluxe', maxGuests: 3, bedSummary: '1 king bed + sofa', mult: 1.35 },
      ];
      const existingRooms = await prisma.room.findMany({
        where: { propertyId: prop.id },
        include: { ratePlans: true },
        orderBy: { createdAt: 'asc' },
      });

      if (existingRooms.length < 2) {
        for (const [idx, spec] of roomSpecs.entries()) {
          if (existingRooms[idx]) continue;
          const plans = [];
          if (p.mode !== 'DAILY' && p.hourly3hPaise) {
            const baseH = Math.round(p.hourly3hPaise * spec.mult);
            plans.push(
              { type: 'HOURLY' as const, slotHours: 3, minHours: 3, pricePaise: baseH, activeDays: [0, 1, 2, 3, 4, 5, 6] },
              { type: 'HOURLY' as const, slotHours: 6, minHours: 3, pricePaise: Math.round(baseH * 1.6), activeDays: [0, 1, 2, 3, 4, 5, 6] },
              { type: 'HOURLY' as const, slotHours: 12, minHours: 3, pricePaise: Math.round(baseH * 2.4), activeDays: [0, 1, 2, 3, 4, 5, 6] },
            );
          }
          if (p.mode !== 'HOURLY' && p.dailyPaise) {
            plans.push({
              type: 'DAILY' as const,
              pricePaise: Math.round(p.dailyPaise * spec.mult),
              activeDays: [0, 1, 2, 3, 4, 5, 6],
            });
          }
          await prisma.room.create({
            data: {
              propertyId: prop.id,
              name: spec.name,
              roomType: spec.roomType,
              maxGuests: spec.maxGuests,
              bedSummary: spec.bedSummary,
              bathSummary: '1 private bathroom',
              ratePlans: { create: plans },
            },
          });
        }
      }

      if (p.mode === 'HOURLY') {
        await prisma.ratePlan.updateMany({
          where: { room: { propertyId: prop.id }, type: 'DAILY' },
          data: { isActive: false },
        });
      } else if (p.mode === 'DAILY') {
        await prisma.ratePlan.updateMany({
          where: { room: { propertyId: prop.id }, type: 'HOURLY' },
          data: { isActive: false },
        });
      }

      const firstRoom = await prisma.room.findFirstOrThrow({
        where: { propertyId: prop.id },
        include: { ratePlans: { take: 1 } },
      });
      propMap.set(p.ref, { id: prop.id, roomId: firstRoom.id, ratePlanId: firstRoom.ratePlans[0].id });
    }

    const colAssignments: Record<string, string[]> = {
      trending: ['LGH-KOC-001', 'LGH-KOC-002', 'LGH-TRV-001'],
      'pool-stays': ['LGH-KOC-002', 'LGH-KOC-003', 'LGH-TRV-003'],
      'couple-friendly': ['LGH-KOC-002', 'LGH-KLM-001', 'LGH-TRV-003'],
      'business-stays': ['LGH-KOC-001', 'LGH-TRV-002', 'LGH-KLM-003'],
      'near-the-beach': ['LGH-KOC-002', 'LGH-TRV-001', 'LGH-TRV-003'],
    };
    for (const [idx, col] of COLLECTIONS_SEED.entries()) {
      const collection = await prisma.collection.upsert({
        where: { slug: col.slug },
        update: { title: col.title, subtitle: col.subtitle, sortOrder: idx, isActive: true },
        create: { slug: col.slug, title: col.title, subtitle: col.subtitle, sortOrder: idx },
      });
      for (const [itemIdx, ref] of (colAssignments[col.slug] ?? []).entries()) {
        const pInfo = propMap.get(ref);
        if (!pInfo) continue;
        await prisma.collectionItem.upsert({
          where: { collectionId_propertyId: { collectionId: collection.id, propertyId: pInfo.id } },
          update: { sortOrder: itemIdx },
          create: { collectionId: collection.id, propertyId: pInfo.id, sortOrder: itemIdx },
        });
      }
    }

    for (const [idx, rev] of SAMPLE_REVIEWS.entries()) {
      const pInfo = propMap.get(rev.propRef);
      const guest = guests[rev.guestIdx];
      if (!pInfo || !guest) continue;
      const bookingRef = `SEED-REV-${rev.propRef}-${idx + 1}`;
      let booking = await prisma.booking.findUnique({ where: { referenceCode: bookingRef } });
      if (!booking) {
        const startAt = new Date(Date.UTC(2025, 0, 10 + idx * 2, 6, 0, 0));
        const endAt = new Date(startAt.getTime() + 3 * 3600_000);
        booking = await prisma.booking.create({
          data: {
            referenceCode: bookingRef,
            guestId: guest.id,
            roomId: pInfo.roomId,
            ratePlanId: pInfo.ratePlanId,
            bookingType: 'HOURLY',
            startAt,
            endAt,
            bufferEndAt: new Date(endAt.getTime() + 3600_000),
            baseAmountPaise: 60000,
            gstPaise: 7200,
            commissionPaise: 9000,
            totalAmountPaise: 67200,
            status: 'COMPLETED',
          },
        });
      }
      await prisma.review.upsert({
        where: { bookingId: booking.id },
        update: { rating: rev.rating, comment: rev.comment, isHidden: false },
        create: { bookingId: booking.id, propertyId: pInfo.id, guestId: guest.id, rating: rev.rating, comment: rev.comment },
      });
    }

    for (const [idx, faq] of FAQS_SEED.entries()) {
      await prisma.faqEntry.upsert({ where: { slug: faq.slug }, update: {}, create: { ...faq, sortOrder: idx } });
    }
    for (const s of SETTINGS_SEED) {
      await prisma.adminSetting.upsert({ where: { key: s.key }, update: {}, create: { key: s.key, value: s.value } });
    }
    const validFrom = new Date(Date.now() - 86_400_000);
    const validTo = new Date(Date.now() + 180 * 86_400_000);
    for (const c of SAMPLE_COUPONS_SEED) {
      await prisma.coupon.upsert({ where: { code: c.code }, update: { isActive: true, validFrom, validTo }, create: { ...c, validFrom, validTo, isActive: true } });
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
