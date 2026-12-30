import { Injectable, NotFoundException } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';
import type { AdminCollectionItem, PropertySummaryResponse } from '@letgethome/types';
import { AuditService } from '../audit/audit.service.js';
import { summarizeProperty } from '../properties/property-summary.mapper.js';
import { CollectionsRepository } from './collections.repository.js';

export class CreateCollectionDto {
  @IsString() @MinLength(2) @MaxLength(60) slug!: string;
  @IsString() @MinLength(2) @MaxLength(100) title!: string;
  @IsOptional() @IsString() @MaxLength(200) subtitle?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder = 0;
}

export class UpdateCollectionDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(100) title?: string;
  @IsOptional() @IsString() @MaxLength(200) subtitle?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder?: number;
}

export class SetCollectionItemsDto {
  @IsArray() @IsUUID('4', { each: true }) propertyIds!: string[];
}

export { summarizeProperty };

@Injectable()
export class CollectionsService {
  constructor(
    private readonly repo: CollectionsRepository,
    private readonly audit: AuditService,
  ) {}

  async getPublicBySlug(slug: string) {
    const col = await this.repo.findPublicCollectionBySlug(slug);
    if (!col) throw new NotFoundException('Collection not found');
    return {
      id: col.id,
      slug: col.slug,
      title: col.title,
      subtitle: col.subtitle,
      items: col.items.map((i) => summarizeProperty(i.property)),
    };
  }

  async getSimilarStays(slugOrId: string): Promise<PropertySummaryResponse[]> {
    const target = await this.repo.findPropertyForSimilar(slugOrId);
    if (!target) throw new NotFoundException('Property not found');

    const targetPrices = target.rooms.flatMap((r) => r.ratePlans.map((rp) => rp.pricePaise));
    const basePrice = targetPrices.length ? Math.min(...targetPrices) : 0;
    const candidates = await this.repo.findActiveCandidatesInCity(target.cityId, target.id);

    const scored = candidates
      .map((c) => {
        const summary = summarizeProperty(c);
        const candPrice = summary.minHourlyPaise ?? summary.minDailyPaise ?? 0;
        const priceRatio = basePrice > 0 && candPrice > 0 ? Math.abs(candPrice - basePrice) / basePrice : 0;
        const sameArea = c.areaId === target.areaId ? 0 : 1;
        return { summary, sameArea, priceRatio };
      })
      .filter((x) => basePrice === 0 || x.priceRatio <= 0.4)
      .sort((a, b) => a.sameArea - b.sameArea || a.priceRatio - b.priceRatio)
      .slice(0, 4);

    return scored.map((s) => s.summary);
  }

  private toAdminDto(c: {
    id: string;
    slug: string;
    title: string;
    subtitle: string | null;
    isActive: boolean;
    sortOrder: number;
    items: Array<{ propertyId: string }>;
  }): AdminCollectionItem {
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      subtitle: c.subtitle,
      isActive: c.isActive,
      sortOrder: c.sortOrder,
      propertyIds: c.items.map((i) => i.propertyId),
    };
  }

  async listAdmin(): Promise<AdminCollectionItem[]> {
    const rows = await this.repo.listAllAdmin();
    return rows.map((r) => this.toAdminDto(r));
  }

  async createAdmin(adminUserId: string, dto: CreateCollectionDto): Promise<AdminCollectionItem> {
    const row = await this.repo.createCollection({
      slug: dto.slug.trim().toLowerCase(),
      title: dto.title.trim(),
      subtitle: dto.subtitle?.trim() || null,
      sortOrder: dto.sortOrder ?? 0,
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_COLLECTION_CREATED',
      entityType: 'Collection',
      entityId: row.id,
      metadata: { slug: row.slug, title: row.title },
    });
    return this.toAdminDto(row);
  }

  async updateAdmin(adminUserId: string, id: string, dto: UpdateCollectionDto): Promise<AdminCollectionItem> {
    const row = await this.repo.updateCollection(id, {
      ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
      ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle.trim() || null } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_COLLECTION_UPDATED',
      entityType: 'Collection',
      entityId: id,
      metadata: { isActive: row.isActive, sortOrder: row.sortOrder },
    });
    return this.toAdminDto(row);
  }

  async setItemsAdmin(adminUserId: string, id: string, propertyIds: string[]): Promise<AdminCollectionItem> {
    const row = await this.repo.replaceItems(id, propertyIds);
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_COLLECTION_ITEMS_UPDATED',
      entityType: 'Collection',
      entityId: id,
      metadata: { count: propertyIds.length },
    });
    return this.toAdminDto(row);
  }
}
