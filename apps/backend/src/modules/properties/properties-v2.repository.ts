import { Injectable } from '@nestjs/common';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  CreatePropertyDto,
  CreateRoomDto,
  UpdatePropertyDto,
  UpdateRoomDto,
} from './dto/property.dto.js';
import type { NearbyPlaceInputDto, PropertyFaqInputDto } from './dto/property-v2.dto.js';

export function sanitizePropertyData(dto: CreatePropertyDto | UpdatePropertyDto) {
  const highlights = dto.highlights?.map((h) => ({
    iconKey: sanitizePlainText(h.iconKey).slice(0, 32) || 'sparkles',
    title: sanitizePlainText(h.title),
    text: sanitizePlainText(h.text),
  }));
  const languagesSpoken = dto.languagesSpoken
    ?.map((l) => sanitizePlainText(l))
    .filter((l) => l.length > 0);

  return {
    ...(dto.name !== undefined ? { name: sanitizePlainText(dto.name) } : {}),
    ...(dto.type !== undefined ? { type: dto.type } : {}),
    ...(dto.description !== undefined ? { description: sanitizePlainText(dto.description) } : {}),
    ...(dto.addressLine !== undefined ? { addressLine: sanitizePlainText(dto.addressLine) } : {}),
    ...(dto.lat !== undefined ? { lat: dto.lat } : {}),
    ...(dto.lng !== undefined ? { lng: dto.lng } : {}),
    ...(dto.checkinTime !== undefined ? { checkinTime: dto.checkinTime } : {}),
    ...(dto.checkoutTime !== undefined ? { checkoutTime: dto.checkoutTime } : {}),
    ...(dto.starClass !== undefined ? { starClass: dto.starClass, starClassConfirmed: false } : {}),
    ...(dto.bedrooms !== undefined ? { bedrooms: dto.bedrooms } : {}),
    ...(dto.bathrooms !== undefined ? { bathrooms: dto.bathrooms } : {}),
    ...(dto.areaSqft !== undefined ? { areaSqft: dto.areaSqft } : {}),
    ...(dto.yearOpened !== undefined ? { yearOpened: dto.yearOpened } : {}),
    ...(dto.totalRooms !== undefined ? { totalRooms: dto.totalRooms } : {}),
    ...(dto.about !== undefined ? { about: dto.about ? sanitizePlainText(dto.about) : null } : {}),
    ...(highlights !== undefined ? { highlights } : {}),
    ...(languagesSpoken !== undefined ? { languagesSpoken } : {}),
    ...(dto.breakfastPricePaise !== undefined ? { breakfastPricePaise: dto.breakfastPricePaise } : {}),
    ...(dto.wifiFeePaise !== undefined ? { wifiFeePaise: dto.wifiFeePaise } : {}),
    ...(dto.announcements !== undefined
      ? { announcements: dto.announcements ? sanitizePlainText(dto.announcements) : null }
      : {}),
    ...(dto.houseRules !== undefined
      ? { houseRules: dto.houseRules ? sanitizePlainText(dto.houseRules) : null }
      : {}),
    ...(dto.policyNotes !== undefined
      ? { policyNotes: dto.policyNotes ? sanitizePlainText(dto.policyNotes) : null }
      : {}),
    ...(dto.googlePlaceId !== undefined
      ? {
          googlePlaceId: dto.googlePlaceId ? sanitizePlainText(dto.googlePlaceId).slice(0, 160) || null : null,
          googlePlaceIdConfirmed: false,
        }
      : {}),
  };
}

export function sanitizeRoomData(dto: CreateRoomDto | UpdateRoomDto) {
  return {
    ...(dto.name !== undefined ? { name: sanitizePlainText(dto.name) } : {}),
    ...(dto.roomType !== undefined ? { roomType: sanitizePlainText(dto.roomType) } : {}),
    ...(dto.maxGuests !== undefined ? { maxGuests: dto.maxGuests } : {}),
    ...(dto.bedSummary !== undefined ? { bedSummary: sanitizePlainText(dto.bedSummary) } : {}),
    ...(dto.bathSummary !== undefined ? { bathSummary: sanitizePlainText(dto.bathSummary) } : {}),
    ...(dto.sizeSqm !== undefined ? { sizeSqm: dto.sizeSqm } : {}),
    ...(dto.viewTags !== undefined ? { viewTags: dto.viewTags } : {}),
    ...(dto.hasKitchen !== undefined ? { hasKitchen: dto.hasKitchen } : {}),
    ...(dto.hasBalcony !== undefined ? { hasBalcony: dto.hasBalcony } : {}),
    ...(dto.bathroomCount !== undefined ? { bathroomCount: dto.bathroomCount } : {}),
    ...('isActive' in dto && dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
  };
}

@Injectable()
export class PropertiesV2Repository {
  constructor(private readonly prisma: PrismaService) {}

  findPropertyForSubmitValidation(propertyId: string) {
    return this.prisma.client.property.findUnique({
      where: { id: propertyId },
      select: {
        id: true,
        bedrooms: true,
        bathrooms: true,
        areaSqft: true,
        about: true,
        languagesSpoken: true,
        photos: { select: { id: true }, take: 1 },
        rooms: {
          where: { isActive: true },
          select: { id: true, bedSummary: true, sizeSqm: true, bathroomCount: true },
        },
      },
    });
  }

  async replaceNearbyPlaces(propertyId: string, places: NearbyPlaceInputDto[]) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.nearbyPlace.deleteMany({ where: { propertyId } });
      if (places.length > 0) {
        await tx.nearbyPlace.createMany({
          data: places.map((p, idx) => ({
            propertyId,
            name: sanitizePlainText(p.name),
            type: p.type,
            distanceKm: p.distanceKm,
            sortOrder: idx,
          })),
        });
      }
      return tx.nearbyPlace.findMany({ where: { propertyId }, orderBy: { sortOrder: 'asc' } });
    });
  }

  async replaceFaqs(propertyId: string, faqs: PropertyFaqInputDto[]) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.propertyFaq.deleteMany({ where: { propertyId } });
      if (faqs.length > 0) {
        await tx.propertyFaq.createMany({
          data: faqs.map((f, idx) => ({
            propertyId,
            question: sanitizePlainText(f.question),
            answer: sanitizePlainText(f.answer),
            sortOrder: idx,
          })),
        });
      }
      return tx.propertyFaq.findMany({ where: { propertyId }, orderBy: { sortOrder: 'asc' } });
    });
  }

  async replaceRoomAmenities(roomId: string, amenityIds: string[]) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.roomAmenity.deleteMany({ where: { roomId } });
      if (amenityIds.length > 0) {
        await tx.roomAmenity.createMany({
          data: amenityIds.map((amenityId) => ({ roomId, amenityId })),
        });
      }
      return tx.roomAmenity.findMany({ where: { roomId }, include: { amenity: true } });
    });
  }

  async findBundleExtras(propertyId: string, cityId: string) {
    const [reviewRows, totalReviews, similarCandidates] = await Promise.all([
      this.prisma.client.review.findMany({
        where: { propertyId, isHidden: false },
        orderBy: { createdAt: 'desc' },
        take: 4,
        include: {
          guest: { select: { name: true } },
          booking: {
            select: {
              bookingType: true,
              startAt: true,
              endAt: true,
              room: { select: { roomType: true } },
            },
          },
        },
      }),
      this.prisma.client.review.count({ where: { propertyId, isHidden: false } }),
      this.prisma.client.property.findMany({
        where: { cityId, status: 'ACTIVE', id: { not: propertyId } },
        take: 16,
        include: {
          city: true,
          area: true,
          photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1 },
          amenities: { include: { amenity: true }, orderBy: { amenity: { sortOrder: 'asc' } } },
          rooms: { where: { isActive: true }, include: { ratePlans: { where: { isActive: true } } } },
          reviews: { where: { isHidden: false }, select: { rating: true } },
        },
      }),
    ]);

    return { reviewRows, totalReviews, similarCandidates };
  }
}
