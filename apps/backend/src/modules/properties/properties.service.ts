import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { PaginatedResponse, PropertyDetailBundleResponse, PropertySummaryResponse } from '@letgethome/types';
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
import { assemblePropertyBundle } from './property-bundle.helper.js';
import { formatPublicPropertyDetail } from './property-detail.mapper.js';
import { summarizeProperty } from './property-summary.mapper.js';
import { PropertiesRepository } from './properties.repository.js';
import { PropertiesV2Repository } from './properties-v2.repository.js';
import type { NearbyPlaceInputDto, PropertyFaqInputDto } from './dto/property-v2.dto.js';

@Injectable()
export class PropertiesService {
  constructor(
    private readonly repo: PropertiesRepository,
    private readonly v2Repo: PropertiesV2Repository,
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
    const prop = await this.v2Repo.findPropertyForSubmitValidation(propertyId);
    if (!prop) throw new NotFoundException('Property not found');

    const fieldErrors: Record<string, string> = {};
    if (!prop.bedrooms || prop.bedrooms < 1) fieldErrors.bedrooms = 'Enter at least 1 bedroom.';
    if (!prop.bathrooms || prop.bathrooms < 1) fieldErrors.bathrooms = 'Enter at least 1 bathroom.';
    if (!prop.areaSqft || prop.areaSqft < 50) fieldErrors.areaSqft = 'Property area must be at least 50 sq ft.';
    if (!prop.about || prop.about.trim().length < 20) {
      fieldErrors.about = 'Add an About description (at least 20 characters).';
    }
    if (!prop.languagesSpoken || prop.languagesSpoken.length === 0) {
      fieldErrors.languagesSpoken = 'Select or enter at least one language spoken.';
    }
    if (prop.photos.length === 0) fieldErrors.photos = 'Upload at least 1 property photo.';
    if (prop.rooms.length === 0) {
      fieldErrors.rooms = 'Add at least 1 active room before submitting for approval.';
    } else if (prop.rooms.some((r) => !r.bedSummary?.trim() || !r.sizeSqm || r.sizeSqm < 5 || r.bathroomCount < 1)) {
      fieldErrors.roomSpecs = 'Each active room must have size (min 5 sqm), bed summary, and bathroom count.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw new BadRequestException({
        message: 'Please complete required listing fields before submitting for approval.',
        fieldErrors,
      });
    }

    const submitted = await this.repo.submitProperty(propertyId);
    await this.audit.record({ actorId: userId, action: 'PROPERTY_SUBMITTED', entityType: 'Property', entityId: propertyId });
    return submitted;
  }

  async setNearbyPlaces(userId: string, propertyId: string, places: NearbyPlaceInputDto[]) {
    await this.assertPropertyOwner(propertyId, userId);
    const saved = await this.v2Repo.replaceNearbyPlaces(propertyId, places);
    await this.audit.record({ actorId: userId, action: 'PROPERTY_NEARBY_UPDATED', entityType: 'Property', entityId: propertyId });
    return saved;
  }

  async setFaqs(userId: string, propertyId: string, faqs: PropertyFaqInputDto[]) {
    await this.assertPropertyOwner(propertyId, userId);
    const saved = await this.v2Repo.replaceFaqs(propertyId, faqs);
    await this.audit.record({ actorId: userId, action: 'PROPERTY_FAQS_UPDATED', entityType: 'Property', entityId: propertyId });
    return saved;
  }

  async setRoomAmenities(userId: string, roomId: string, amenityIds: string[]) {
    await this.assertRoomOwner(roomId, userId);
    const saved = await this.v2Repo.replaceRoomAmenities(roomId, amenityIds);
    await this.audit.record({ actorId: userId, action: 'ROOM_AMENITIES_UPDATED', entityType: 'Room', entityId: roomId, metadata: { amenityIds } });
    return saved;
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

  async listPublicProperties(
    citySlug?: string,
    page = 1,
    limit = 12,
    filters?: { starClass?: number; minRating?: number; minBedrooms?: number; amenities?: string },
  ): Promise<PaginatedResponse<PropertySummaryResponse>> {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(50, Math.max(1, limit));
    const amenityCodes = filters?.amenities?.split(',').map((s) => s.trim()).filter(Boolean);
    const rows = await this.repo.listPublicProperties({
      citySlug,
      starClass: filters?.starClass,
      minBedrooms: filters?.minBedrooms,
      amenityCodes,
    });
    const summarized = rows.map(summarizeProperty).filter((item) => {
      if (filters?.minRating !== undefined) {
        return Boolean(item.reviewSummary && item.reviewSummary.averageRating >= filters.minRating);
      }
      return true;
    });
    const total = summarized.length;
    const items = summarized.slice((safePage - 1) * safeLimit, safePage * safeLimit);

    return { total, page: safePage, limit: safeLimit, items };
  }

  async getPublicProperty(slugOrId: string) {
    const property = await this.repo.findPublicProperty(slugOrId);
    if (!property) {
      throw new NotFoundException('Property not found');
    }
    const [ownerReviewCount, siblingRows] = await Promise.all([
      this.repo.countOwnerVisibleReviews(property.ownerId),
      this.repo.findOtherOwnerProperties(property.ownerId, property.id),
    ]);
    const otherOwnerProperties = siblingRows.map(summarizeProperty);
    return formatPublicPropertyDetail(property, ownerReviewCount, otherOwnerProperties);
  }

  async getPublicPropertyBundle(slugOrId: string): Promise<PropertyDetailBundleResponse> {
    const property = await this.repo.findPublicProperty(slugOrId);
    if (!property) {
      throw new NotFoundException('Property not found');
    }
    const [ownerReviewCount, siblingRows, extras] = await Promise.all([
      this.repo.countOwnerVisibleReviews(property.ownerId),
      this.repo.findOtherOwnerProperties(property.ownerId, property.id),
      this.v2Repo.findBundleExtras(property.id, property.cityId),
    ]);

    return assemblePropertyBundle(property, ownerReviewCount, siblingRows, extras);
  }

  listPublicCollections() {
    return this.repo.listPublicCollections();
  }

  getCatalogMeta() {
    return this.repo.getCatalogMeta();
  }
}
