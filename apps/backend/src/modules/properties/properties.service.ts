import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { PaginatedResponse, PropertySummaryResponse, PropertyType } from '@letgethome/types';
import { AuditService } from '../audit/audit.service.js';
import type {
  AttachPhotoDto,
  CreatePropertyDto,
  CreateRoomBlockDto,
  CreateRoomDto,
  RatePlanItemDto,
  UpdatePropertyDto,
  UpdateRoomDto,
} from './dto/property.dto.js';
import { PropertiesRepository } from './properties.repository.js';

@Injectable()
export class PropertiesService {
  constructor(
    private readonly repo: PropertiesRepository,
    private readonly audit: AuditService,
  ) {}

  private async getOwnerProfileId(userId: string): Promise<string> {
    const owner = await this.repo.findOwnerByUserId(userId);
    if (!owner) {
      throw new ForbiddenException('Owner profile not found');
    }
    return owner.id;
  }

  private async assertPropertyOwner(propertyId: string, userId: string) {
    const prop = await this.repo.findPropertyWithOwner(propertyId);
    if (!prop) {
      throw new NotFoundException('Property not found');
    }
    if (prop.owner.userId !== userId) {
      throw new ForbiddenException('You do not own this property');
    }
    return prop;
  }

  private async assertRoomOwner(roomId: string, userId: string) {
    const room = await this.repo.findRoomWithOwner(roomId);
    if (!room) {
      throw new NotFoundException('Room not found');
    }
    if (room.property.owner.userId !== userId) {
      throw new ForbiddenException('You do not own this room');
    }
    return room;
  }

  async listOwnerProperties(userId: string) {
    const ownerId = await this.getOwnerProfileId(userId);
    return this.repo.listByOwner(ownerId);
  }

  async createProperty(userId: string, dto: CreatePropertyDto) {
    const ownerId = await this.getOwnerProfileId(userId);
    const ref = `LGH-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const created = await this.repo.createProperty(ownerId, ref, dto);
    await this.audit.record({ actorId: userId, action: 'PROPERTY_CREATED', entityType: 'Property', entityId: created.id });
    return created;
  }

  async updateProperty(userId: string, propertyId: string, dto: UpdatePropertyDto) {
    await this.assertPropertyOwner(propertyId, userId);
    const updated = await this.repo.updateProperty(propertyId, dto);
    await this.audit.record({ actorId: userId, action: 'PROPERTY_UPDATED', entityType: 'Property', entityId: propertyId });
    return updated;
  }

  async submitProperty(userId: string, propertyId: string) {
    await this.assertPropertyOwner(propertyId, userId);
    const submitted = await this.repo.submitProperty(propertyId);
    await this.audit.record({ actorId: userId, action: 'PROPERTY_SUBMITTED', entityType: 'Property', entityId: propertyId });
    return submitted;
  }

  async setAmenities(userId: string, propertyId: string, amenityIds: string[]) {
    await this.assertPropertyOwner(propertyId, userId);
    const res = await this.repo.setAmenities(propertyId, amenityIds);
    await this.audit.record({ actorId: userId, action: 'PROPERTY_AMENITIES_UPDATED', entityType: 'Property', entityId: propertyId, metadata: { amenityIds } });
    return res;
  }

  async createRoom(userId: string, propertyId: string, dto: CreateRoomDto) {
    await this.assertPropertyOwner(propertyId, userId);
    const room = await this.repo.createRoom(propertyId, dto);
    await this.audit.record({ actorId: userId, action: 'ROOM_CREATED', entityType: 'Room', entityId: room.id });
    return room;
  }

  async updateRoom(userId: string, roomId: string, dto: UpdateRoomDto) {
    await this.assertRoomOwner(roomId, userId);
    const room = await this.repo.updateRoom(roomId, dto);
    await this.audit.record({ actorId: userId, action: 'ROOM_UPDATED', entityType: 'Room', entityId: roomId });
    return room;
  }

  async setRatePlans(userId: string, roomId: string, plans: RatePlanItemDto[]) {
    await this.assertRoomOwner(roomId, userId);
    for (const p of plans) {
      if (p.type === 'HOURLY' && (!p.slotHours || ![3, 6, 12].includes(p.slotHours))) {
        throw new BadRequestException('Hourly rate plans must specify slotHours of 3, 6, or 12');
      }
    }
    const saved = await this.repo.replaceRatePlans(roomId, plans);
    await this.audit.record({ actorId: userId, action: 'RATE_PLANS_UPDATED', entityType: 'Room', entityId: roomId });
    return saved;
  }

  async createBlock(userId: string, roomId: string, dto: CreateRoomBlockDto) {
    await this.assertRoomOwner(roomId, userId);
    const start = new Date(dto.startAt);
    const end = new Date(dto.endAt);
    if (end <= start) {
      throw new BadRequestException('endAt must be after startAt');
    }
    const block = await this.repo.createBlock(roomId, start, end, dto.reason, userId);
    await this.audit.record({ actorId: userId, action: 'ROOM_BLOCK_CREATED', entityType: 'RoomBlock', entityId: block.id });
    return block;
  }

  async deleteBlock(userId: string, blockId: string) {
    const block = await this.repo.findBlockWithOwner(blockId);
    if (!block) {
      throw new NotFoundException('Block not found');
    }
    if (block.room.property.owner.userId !== userId) {
      throw new ForbiddenException('You do not own this room block');
    }
    await this.repo.deleteBlock(blockId);
    await this.audit.record({ actorId: userId, action: 'ROOM_BLOCK_DELETED', entityType: 'RoomBlock', entityId: blockId });
    return { deleted: true };
  }

  async addPropertyPhoto(userId: string, propertyId: string, dto: AttachPhotoDto) {
    await this.assertPropertyOwner(propertyId, userId);
    const photo = await this.repo.addPropertyPhoto(propertyId, dto);
    await this.audit.record({ actorId: userId, action: 'PROPERTY_PHOTO_ADDED', entityType: 'PropertyPhoto', entityId: photo.id });
    return photo;
  }

  async addRoomPhoto(userId: string, roomId: string, dto: AttachPhotoDto) {
    await this.assertRoomOwner(roomId, userId);
    const photo = await this.repo.addRoomPhoto(roomId, dto);
    await this.audit.record({ actorId: userId, action: 'ROOM_PHOTO_ADDED', entityType: 'RoomPhoto', entityId: photo.id });
    return photo;
  }

  async setCoverPhoto(userId: string, photoId: string, target: 'property' | 'room') {
    if (target === 'property') {
      const photo = await this.repo.findPropertyPhoto(photoId);
      if (!photo) throw new NotFoundException('Photo not found');
      if (photo.property.owner.userId !== userId) throw new ForbiddenException('You do not own this photo');
      const updated = await this.repo.setPropertyCover(photo.propertyId, photoId);
      await this.audit.record({ actorId: userId, action: 'PROPERTY_COVER_SET', entityType: 'PropertyPhoto', entityId: photoId });
      return updated;
    }
    const photo = await this.repo.findRoomPhoto(photoId);
    if (!photo) throw new NotFoundException('Photo not found');
    if (photo.room.property.owner.userId !== userId) throw new ForbiddenException('You do not own this photo');
    const updated = await this.repo.setRoomCover(photo.roomId, photoId);
    await this.audit.record({ actorId: userId, action: 'ROOM_COVER_SET', entityType: 'RoomPhoto', entityId: photoId });
    return updated;
  }

  async listPublicProperties(citySlug?: string, page = 1, limit = 12): Promise<PaginatedResponse<PropertySummaryResponse>> {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));
    const { items, total } = await this.repo.listPublicProperties(citySlug, safePage, safeLimit);

    return {
      total,
      page: safePage,
      limit: safeLimit,
      items: items.map((p) => {
        const plans = p.rooms.flatMap((r) => r.ratePlans);
        const hourly = plans.filter((pl) => pl.type === 'HOURLY').map((pl) => pl.pricePaise);
        const daily = plans.filter((pl) => pl.type === 'DAILY').map((pl) => pl.pricePaise);
        const revCount = p.reviews.length;
        const avgRating =
          revCount > 0 ? Math.round((p.reviews.reduce((s, r) => s + r.rating, 0) / revCount) * 10) / 10 : 0;
        return {
          id: p.id,
          referenceCode: p.referenceCode,
          name: p.name,
          type: p.type as PropertyType,
          cityName: p.city.name,
          areaName: p.area.name,
          verified: p.verified,
          coverPhotoUrl: p.photos[0]?.url ?? null,
          minHourlyPaise: hourly.length > 0 ? Math.min(...hourly) : null,
          minDailyPaise: daily.length > 0 ? Math.min(...daily) : null,
          ...(revCount > 0 ? { reviewSummary: { averageRating: avgRating, count: revCount } } : {}),
        };
      }),
    };
  }

  async getPublicProperty(slugOrId: string) {
    const property = await this.repo.findPublicProperty(slugOrId);
    if (!property) {
      throw new NotFoundException('Property not found');
    }
    const { reviews, ...rest } = property;
    const revCount = reviews.length;
    const avgRating =
      revCount > 0 ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / revCount) * 10) / 10 : 0;
    return {
      ...rest,
      ...(revCount > 0 ? { reviewSummary: { averageRating: avgRating, count: revCount } } : {}),
    };
  }

  listPublicCollections() {
    return this.repo.listPublicCollections();
  }

  getCatalogMeta() {
    return this.repo.getCatalogMeta();
  }
}
