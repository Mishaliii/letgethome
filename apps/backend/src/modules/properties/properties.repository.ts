import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  AttachPhotoDto,
  CreatePropertyDto,
  CreateRoomDto,
  RatePlanItemDto,
  UpdatePropertyDto,
  UpdateRoomDto,
} from './dto/property.dto.js';
import { sanitizePropertyData, sanitizeRoomData } from './properties-v2.repository.js';

@Injectable()
export class PropertiesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findOwnerByUserId(userId: string) {
    return this.prisma.client.ownerProfile.findUnique({ where: { userId } });
  }

  listByOwner(ownerId: string) {
    return this.prisma.client.property.findMany({
      where: { ownerId },
      include: {
        city: true,
        area: true,
        amenities: { include: { amenity: true }, orderBy: { amenity: { sortOrder: 'asc' } } },
        nearbyPlaces: { orderBy: { sortOrder: 'asc' } },
        faqs: { orderBy: { sortOrder: 'asc' } },
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
        rooms: {
          include: {
            photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
            amenities: { include: { amenity: true }, orderBy: { amenity: { sortOrder: 'asc' } } },
            ratePlans: true,
            blocks: { orderBy: { startAt: 'asc' } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getCatalogMeta() {
    const [cities, areas, amenities] = await Promise.all([
      this.prisma.client.city.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      this.prisma.client.area.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.client.amenity.findMany({ orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }] }),
    ]);
    return { cities, areas, amenities };
  }

  findPropertyWithOwner(propertyId: string) {
    return this.prisma.client.property.findUnique({
      where: { id: propertyId },
      include: { owner: true },
    });
  }

  createProperty(ownerId: string, referenceCode: string, dto: CreatePropertyDto) {
    const clean = sanitizePropertyData(dto);
    return this.prisma.client.property.create({
      data: {
        ownerId,
        referenceCode,
        name: clean.name!,
        type: clean.type!,
        description: clean.description!,
        addressLine: clean.addressLine!,
        cityId: dto.cityId,
        areaId: dto.areaId,
        lat: dto.lat,
        lng: dto.lng,
        ...clean,
        starClassConfirmed: false,
        status: 'DRAFT',
      },
    });
  }

  updateProperty(id: string, dto: UpdatePropertyDto) {
    return this.prisma.client.property.update({ where: { id }, data: sanitizePropertyData(dto) });
  }

  submitProperty(id: string) {
    return this.prisma.client.property.update({
      where: { id },
      data: { status: 'PENDING_REVIEW', rejectionReason: null },
    });
  }

  async setAmenities(propertyId: string, amenityIds: string[]) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.propertyAmenity.deleteMany({ where: { propertyId } });
      if (amenityIds.length > 0) {
        await tx.propertyAmenity.createMany({
          data: amenityIds.map((amenityId) => ({ propertyId, amenityId })),
        });
      }
      return tx.propertyAmenity.findMany({ where: { propertyId }, include: { amenity: true } });
    });
  }

  findRoomWithOwner(roomId: string) {
    return this.prisma.client.room.findUnique({
      where: { id: roomId },
      include: { property: { include: { owner: true } } },
    });
  }

  createRoom(propertyId: string, dto: CreateRoomDto) {
    const clean = sanitizeRoomData(dto);
    return this.prisma.client.room.create({
      data: {
        propertyId,
        name: clean.name!,
        roomType: clean.roomType!,
        maxGuests: dto.maxGuests,
        bedSummary: clean.bedSummary!,
        bathSummary: clean.bathSummary!,
        ...clean,
      },
    });
  }

  updateRoom(roomId: string, dto: UpdateRoomDto) {
    return this.prisma.client.room.update({ where: { id: roomId }, data: sanitizeRoomData(dto) });
  }

  async replaceRatePlans(roomId: string, plans: RatePlanItemDto[]) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.ratePlan.deleteMany({ where: { roomId } });
      await tx.ratePlan.createMany({
        data: plans.map((p) => ({
          roomId,
          type: p.type,
          slotHours: p.slotHours ?? null,
          minHours: p.minHours ?? null,
          pricePaise: p.pricePaise,
          activeDays: p.activeDays,
          isActive: p.isActive ?? true,
        })),
      });
      return tx.ratePlan.findMany({ where: { roomId } });
    });
  }

  createBlock(roomId: string, startAt: Date, endAt: Date, reason: string | undefined, createdBy: string) {
    return this.prisma.client.roomBlock.create({
      data: { roomId, startAt, endAt, reason, createdBy },
    });
  }

  findBlockWithOwner(blockId: string) {
    return this.prisma.client.roomBlock.findUnique({
      where: { id: blockId },
      include: { room: { include: { property: { include: { owner: true } } } } },
    });
  }

  deleteBlock(blockId: string) {
    return this.prisma.client.roomBlock.delete({ where: { id: blockId } });
  }

  async addPropertyPhoto(propertyId: string, dto: AttachPhotoDto) {
    return this.prisma.client.$transaction(async (tx) => {
      if (dto.isCover) {
        await tx.propertyPhoto.updateMany({ where: { propertyId }, data: { isCover: false } });
      }
      return tx.propertyPhoto.create({
        data: {
          propertyId,
          storageKey: dto.storageKey,
          url: dto.url,
          sortOrder: dto.sortOrder ?? 0,
          isCover: dto.isCover ?? false,
        },
      });
    });
  }

  async addRoomPhoto(roomId: string, dto: AttachPhotoDto) {
    return this.prisma.client.$transaction(async (tx) => {
      if (dto.isCover) {
        await tx.roomPhoto.updateMany({ where: { roomId }, data: { isCover: false } });
      }
      return tx.roomPhoto.create({
        data: {
          roomId,
          storageKey: dto.storageKey,
          url: dto.url,
          sortOrder: dto.sortOrder ?? 0,
          isCover: dto.isCover ?? false,
        },
      });
    });
  }

  findPropertyPhoto(photoId: string) {
    return this.prisma.client.propertyPhoto.findUnique({
      where: { id: photoId },
      include: { property: { include: { owner: true } } },
    });
  }

  findRoomPhoto(photoId: string) {
    return this.prisma.client.roomPhoto.findUnique({
      where: { id: photoId },
      include: { room: { include: { property: { include: { owner: true } } } } },
    });
  }

  async setPropertyCover(propertyId: string, photoId: string) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.propertyPhoto.updateMany({ where: { propertyId }, data: { isCover: false } });
      return tx.propertyPhoto.update({ where: { id: photoId }, data: { isCover: true } });
    });
  }

  async setRoomCover(roomId: string, photoId: string) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.roomPhoto.updateMany({ where: { roomId }, data: { isCover: false } });
      return tx.roomPhoto.update({ where: { id: photoId }, data: { isCover: true } });
    });
  }

  private publicSummaryInclude() {
    return {
      city: true,
      area: true,
      photos: { orderBy: [{ isCover: 'desc' as const }, { sortOrder: 'asc' as const }], take: 1 },
      amenities: { include: { amenity: true }, orderBy: { amenity: { sortOrder: 'asc' as const } } },
      rooms: { where: { isActive: true }, include: { ratePlans: { where: { isActive: true } } } },
      reviews: { where: { isHidden: false }, select: { rating: true } },
    };
  }

  async listPublicProperties(filters: { citySlug?: string; starClass?: number; minBedrooms?: number; amenityCodes?: string[] }) {
    const where = {
      status: 'ACTIVE' as const,
      ...(filters.citySlug ? { city: { slug: filters.citySlug } } : {}),
      ...(filters.starClass !== undefined ? { starClass: filters.starClass, starClassConfirmed: true } : {}),
      ...(filters.minBedrooms !== undefined ? { bedrooms: { gte: filters.minBedrooms } } : {}),
      ...(filters.amenityCodes && filters.amenityCodes.length > 0
        ? { AND: filters.amenityCodes.map((code) => ({ amenities: { some: { amenity: { code } } } })) }
        : {}),
    };
    return this.prisma.client.property.findMany({
      where,
      include: this.publicSummaryInclude(),
      orderBy: [{ featuredOrder: { sort: 'asc', nulls: 'last' } }, { verified: 'desc' }, { createdAt: 'desc' }],
    });
  }

  findOtherOwnerProperties(ownerId: string, excludePropertyId: string) {
    return this.prisma.client.property.findMany({
      where: { ownerId, status: 'ACTIVE', id: { not: excludePropertyId } },
      include: this.publicSummaryInclude(),
      orderBy: [{ verified: 'desc' }, { createdAt: 'desc' }],
      take: 3,
    });
  }

  findPublicProperty(slugOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    return this.prisma.client.property.findFirst({
      where: { status: 'ACTIVE', ...(isUuid ? { id: slugOrId } : { referenceCode: slugOrId }) },
      include: {
        city: true,
        area: true,
        owner: { include: { user: { select: { name: true } }, _count: { select: { properties: true } } } },
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
        amenities: { include: { amenity: true }, orderBy: { amenity: { sortOrder: 'asc' } } },
        nearbyPlaces: { orderBy: { sortOrder: 'asc' } },
        faqs: { orderBy: { sortOrder: 'asc' } },
        reviews: {
          where: { isHidden: false },
          select: { rating: true, cleanliness: true, location: true, value: true, facilities: true, service: true },
        },
        rooms: {
          where: { isActive: true },
          include: {
            photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
            ratePlans: { where: { isActive: true } },
            amenities: { include: { amenity: true }, orderBy: { amenity: { sortOrder: 'asc' } } },
          },
        },
      },
    });
  }

  countOwnerVisibleReviews(ownerId: string) {
    return this.prisma.client.review.count({ where: { isHidden: false, property: { ownerId } } });
  }

  listPublicCollections() {
    return this.prisma.client.collection.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        items: {
          orderBy: { sortOrder: 'asc' },
          include: {
            property: {
              include: {
                city: true,
                area: true,
                photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1 },
              },
            },
          },
        },
      },
    });
  }
}
