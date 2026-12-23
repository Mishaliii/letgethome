import type { PrismaClient } from '../src/generated/prisma/client.js';
import {
  approxDistanceKm,
  CITY_LANDMARKS,
  PROPERTY_V2_META,
} from './seed-listing-v2-data.js';

const REVIEW_POOL = [
  {
    title: 'Clean rooms and effortless arrival',
    guestType: 'business',
    rating: 5, cleanliness: 5, location: 5, value: 4, facilities: 5, service: 5,
    comment: 'Spotless rooms, responsive staff, and zero delays during our midday work stopover.',
  },
  {
    title: 'Comfortable short break',
    guestType: 'couple',
    rating: 4, cleanliness: 4, location: 5, value: 4, facilities: 4, service: 5,
    comment: 'Bright room and calm surroundings, very easy access to local eateries.',
  },
  {
    title: 'Great value for hourly booking',
    guestType: 'solo',
    rating: 5, cleanliness: 5, location: 4, value: 5, facilities: 4, service: 5,
    comment: 'Paid only for the 6 hours I needed between flights; Wi-Fi held video calls steadily.',
  },
  {
    title: 'Spacious family layout',
    guestType: 'family',
    rating: 4, cleanliness: 5, location: 4, value: 4, facilities: 4, service: 4,
    comment: 'Fresh linen and hot water all day. Kids loved the open seating area.',
  },
  {
    title: 'Well kept and quiet at night',
    guestType: 'group',
    rating: 5, cleanliness: 5, location: 5, value: 5, facilities: 4, service: 5,
    comment: 'Accurate photos, smooth key handover, and dedicated parking right inside the gate.',
  },
  {
    title: 'Dependable stay near transit',
    guestType: 'business',
    rating: 4, cleanliness: 4, location: 5, value: 4, facilities: 4, service: 4,
    comment: 'Desk lighting was bright and air conditioning cooled the room quickly.',
  },
  {
    title: 'Relaxed weekend escape',
    guestType: 'couple',
    rating: 5, cleanliness: 5, location: 5, value: 4, facilities: 5, service: 5,
    comment: 'Peaceful balcony breeze in the evening and courteous hospitality from hosts.',
  },
  {
    title: 'Neat room, slight street hum',
    guestType: 'solo',
    rating: 4, cleanliness: 4, location: 4, value: 5, facilities: 4, service: 4,
    comment: 'Friendly reception and crisp sheets; closing the balcony door kept it peaceful.',
  },
  {
    title: 'Smooth late afternoon check-in',
    guestType: 'family',
    rating: 5, cleanliness: 5, location: 4, value: 5, facilities: 5, service: 5,
    comment: 'Everything matched the listing description accurately without hidden surprises.',
  },
  {
    title: 'Refreshing layover spot',
    guestType: 'business',
    rating: 4, cleanliness: 5, location: 5, value: 4, facilities: 4, service: 4,
    comment: 'Quick shower, coffee kettle, and back on the road in three hours.',
  },
];

const REVIEW_COUNTS: Record<string, number> = {
  'LGH-KOC-001': 10,
  'LGH-KOC-002': 9,
  'LGH-TRV-001': 8,
  'LGH-KLM-001': 8,
};

export async function seedPropertyV2Details(
  prisma: PrismaClient,
  prop: { id: string; ref: string; citySlug: string; lat: number; lng: number },
  amenityMap: Map<string, string>,
): Promise<void> {
  const meta = PROPERTY_V2_META[prop.ref];
  if (!meta) return;

  await prisma.property.update({
    where: { id: prop.id },
    data: {
      starClass: meta.starClass,
      starClassConfirmed: meta.starClassConfirmed,
      bedrooms: meta.bedrooms,
      bathrooms: meta.bathrooms,
      areaSqft: meta.areaSqft,
      yearOpened: meta.yearOpened,
      totalRooms: meta.totalRooms,
      about: meta.about,
      highlights: meta.highlights as unknown as object,
      languagesSpoken: meta.languagesSpoken,
      breakfastPricePaise: meta.breakfastPricePaise,
      wifiFeePaise: meta.wifiFeePaise,
      announcements: meta.announcements,
      policyNotes: meta.policyNotes,
    },
  });

  // Nearby places computed from real city landmark coordinates
  const landmarks = CITY_LANDMARKS[prop.citySlug] ?? [];
  await prisma.nearbyPlace.deleteMany({ where: { propertyId: prop.id } });
  if (landmarks.length > 0) {
    await prisma.nearbyPlace.createMany({
      data: landmarks.map((lm, idx) => ({
        propertyId: prop.id,
        name: lm.name,
        type: lm.type,
        distanceKm: approxDistanceKm(prop.lat, prop.lng, lm.lat, lm.lng),
        sortOrder: idx,
      })),
    });
  }

  // Property FAQs (3-4 per property)
  await prisma.propertyFaq.deleteMany({ where: { propertyId: prop.id } });
  await prisma.propertyFaq.createMany({
    data: [
      {
        propertyId: prop.id,
        question: 'Can I book this stay by the hour as well as overnight?',
        answer: 'Hourly (3/6/12h) and daily availability depend on active rate plans shown under Rooms & rates.',
        sortOrder: 0,
      },
      {
        propertyId: prop.id,
        question: 'Is Wi-Fi or parking billed separately?',
        answer:
          meta.wifiFeePaise === 0
            ? 'Wi-Fi is included at no extra fee, and private on-site parking is available.'
            : `Wi-Fi is available for ₹${Math.round(meta.wifiFeePaise / 100)}.`,
        sortOrder: 1,
      },
      {
        propertyId: prop.id,
        question: 'What ID is needed when arriving for check-in?',
        answer: 'Every adult guest presents a valid government-issued photo ID at reception.',
        sortOrder: 2,
      },
    ],
  });

  // Update rooms & room-level amenities
  const rooms = await prisma.room.findMany({ where: { propertyId: prop.id }, orderBy: { createdAt: 'asc' } });
  for (const [idx, room] of rooms.entries()) {
    await prisma.room.update({
      where: { id: room.id },
      data: {
        sizeSqm: meta.roomSizeSqm[idx] ?? meta.roomSizeSqm[0],
        viewTags: meta.viewTags,
        hasKitchen: meta.hasKitchen,
        hasBalcony: meta.hasBalcony,
        bathroomCount: idx > 0 && meta.bathrooms > 1 ? 2 : 1,
      },
    });
    for (const code of meta.roomAmenityCodes) {
      const amenityId = amenityMap.get(code);
      if (!amenityId) continue;
      await prisma.roomAmenity.upsert({
        where: { roomId_amenityId: { roomId: room.id, amenityId } },
        update: {},
        create: { roomId: room.id, amenityId },
      });
    }
  }
}

export async function seedPropertyReviewsV2(
  prisma: PrismaClient,
  propMap: Map<string, { id: string; roomId: string; ratePlanId: string }>,
  guests: Array<{ id: string }>,
): Promise<void> {
  let dayOffset = 0;
  for (const [ref, count] of Object.entries(REVIEW_COUNTS)) {
    const pInfo = propMap.get(ref);
    if (!pInfo) continue;

    for (let i = 0; i < count; i++) {
      const rev = REVIEW_POOL[i % REVIEW_POOL.length];
      const guest = guests[i % guests.length];
      const bookingRef = `SEED-REV-${ref}-${i + 1}`;
      dayOffset++;

      let booking = await prisma.booking.findUnique({ where: { referenceCode: bookingRef } });
      if (!booking) {
        const startAt = new Date(Date.UTC(2025, 0, 1 + dayOffset, 6, 0, 0));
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
        update: {
          rating: rev.rating,
          title: rev.title,
          guestType: rev.guestType,
          cleanliness: rev.cleanliness,
          location: rev.location,
          value: rev.value,
          facilities: rev.facilities,
          service: rev.service,
          comment: rev.comment,
          isHidden: false,
        },
        create: {
          bookingId: booking.id,
          propertyId: pInfo.id,
          guestId: guest.id,
          rating: rev.rating,
          title: rev.title,
          guestType: rev.guestType,
          cleanliness: rev.cleanliness,
          location: rev.location,
          value: rev.value,
          facilities: rev.facilities,
          service: rev.service,
          comment: rev.comment,
        },
      });
    }
  }
}
