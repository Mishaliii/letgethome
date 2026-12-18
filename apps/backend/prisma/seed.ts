import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
import {
  CITIES_SEED,
  COLLECTIONS_SEED,
  FAQS_SEED,
  PROPERTIES_SEED,
  SAMPLE_COUPONS_SEED,
  SETTINGS_SEED,
} from './seed-data.js';

async function main(): Promise<void> {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    await prisma.user.upsert({
      where: { email: 'admin@letgethome.com' },
      update: {},
      create: {
        email: 'admin@letgethome.com',
        name: 'Let Get Home Admin',
        role: 'ADMIN',
        referralCode: 'LGHADMIN',
      },
    });

    const owners = [];
    for (const [idx, email] of ['owner1@letgethome.com', 'owner2@letgethome.com'].entries()) {
      const user = await prisma.user.upsert({
        where: { email },
        update: {},
        create: {
          email,
          name: `Kerala Owner ${idx + 1}`,
          role: 'OWNER',
          referralCode: `LGHOWN0${idx + 1}`,
        },
      });
      const owner = await prisma.ownerProfile.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, businessName: `Malabar Stays ${idx + 1}`, status: 'APPROVED' },
      });
      owners.push(owner);
    }

    const cityAreaMap = new Map<string, { cityId: string; areaId: string }>();
    for (const c of CITIES_SEED) {
      const city = await prisma.city.upsert({
        where: { slug: c.slug },
        update: {},
        create: { name: c.name, slug: c.slug },
      });
      const area = await prisma.area.upsert({
        where: { cityId_slug: { cityId: city.id, slug: c.areaSlug } },
        update: {},
        create: { cityId: city.id, name: c.areaName, slug: c.areaSlug },
      });
      cityAreaMap.set(c.slug, { cityId: city.id, areaId: area.id });
    }

    const seededProperties = [];
    for (const p of PROPERTIES_SEED) {
      const loc = cityAreaMap.get(p.citySlug)!;
      const existing = await prisma.property.findUnique({ where: { referenceCode: p.ref } });
      if (existing) {
        await prisma.propertyPhoto.updateMany({
          where: { propertyId: existing.id, sortOrder: 0 },
          data: { url: p.photoUrl },
        });
        seededProperties.push(existing);
        continue;
      }
      const prop = await prisma.property.create({
        data: {
          ownerId: owners[p.ownerIdx].id,
          referenceCode: p.ref,
          name: p.name,
          type: p.type,
          description: `${p.name} in ${p.address}.`,
          addressLine: p.address,
          cityId: loc.cityId,
          areaId: loc.areaId,
          lat: p.lat,
          lng: p.lng,
          status: 'ACTIVE',
          verified: p.verified,
          photos: {
            create: [
              { storageKey: `seed/${p.ref}-1.jpg`, url: p.photoUrl, sortOrder: 0 },
              { storageKey: `seed/${p.ref}-2.jpg`, url: `${p.photoUrl}+View+2`, sortOrder: 1 },
            ],
          },
        },
      });
      for (let r = 1; r <= p.roomCount; r++) {
        await prisma.room.create({
          data: {
            propertyId: prop.id,
            name: `Room ${r}`,
            roomType: r === 1 ? 'Deluxe' : 'Standard',
            maxGuests: 2,
            bedSummary: '1 double bed',
            bathSummary: '1 private bathroom',
            ratePlans: {
              create: [
                { type: 'HOURLY', slotHours: 3, minHours: 3, pricePaise: p.hourly3hPaise, activeDays: [0, 1, 2, 3, 4, 5, 6] },
                { type: 'HOURLY', slotHours: 6, minHours: 3, pricePaise: Math.round(p.hourly3hPaise * 1.6), activeDays: [0, 1, 2, 3, 4, 5, 6] },
                { type: 'HOURLY', slotHours: 12, minHours: 3, pricePaise: Math.round(p.hourly3hPaise * 2.4), activeDays: [0, 1, 2, 3, 4, 5, 6] },
                { type: 'DAILY', pricePaise: p.dailyPaise, activeDays: [0, 1, 2, 3, 4, 5, 6] },
              ],
            },
          },
        });
      }
      seededProperties.push(prop);
    }

    for (const [idx, col] of COLLECTIONS_SEED.entries()) {
      const collection = await prisma.collection.upsert({
        where: { slug: col.slug },
        update: {},
        create: { slug: col.slug, title: col.title, subtitle: col.subtitle, sortOrder: idx },
      });
      for (const prop of seededProperties.slice(idx, idx + 2)) {
        await prisma.collectionItem.upsert({
          where: { collectionId_propertyId: { collectionId: collection.id, propertyId: prop.id } },
          update: {},
          create: { collectionId: collection.id, propertyId: prop.id, sortOrder: 0 },
        });
      }
    }

    for (const [idx, faq] of FAQS_SEED.entries()) {
      await prisma.faqEntry.upsert({
        where: { slug: faq.slug },
        update: {},
        create: { ...faq, sortOrder: idx },
      });
    }

    for (const s of SETTINGS_SEED) {
      await prisma.adminSetting.upsert({
        where: { key: s.key },
        update: {},
        create: { key: s.key, value: s.value },
      });
    }

    const validFrom = new Date(Date.now() - 86_400_000);
    const validTo = new Date(Date.now() + 180 * 86_400_000);
    for (const c of SAMPLE_COUPONS_SEED) {
      await prisma.coupon.upsert({
        where: { code: c.code },
        update: { isActive: true, validFrom, validTo },
        create: { ...c, validFrom, validTo, isActive: true },
      });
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
