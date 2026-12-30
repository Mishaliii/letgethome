import { Injectable } from '@nestjs/common';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { AuditService } from '../audit/audit.service.js';
import { AdminCatalogRepository } from './admin-catalog.repository.js';
import type {
  AdminAmenityDto,
  AdminAreaDto,
  AdminBannerDto,
  AdminCityDto,
  AdminCouponDto,
  AdminUpdateCouponDto,
} from './dto/admin-ops.dto.js';

@Injectable()
export class AdminCatalogService {
  constructor(
    private readonly catalogRepo: AdminCatalogRepository,
    private readonly audit: AuditService,
  ) {}

  listCoupons() {
    return this.catalogRepo.listCoupons();
  }

  async createCoupon(adminUserId: string, dto: AdminCouponDto) {
    const created = await this.catalogRepo.createCoupon({
      ...dto,
      code: sanitizePlainText(dto.code).toUpperCase(),
      validFrom: new Date(dto.validFrom),
      validTo: new Date(dto.validTo),
    });
    await this.audit.record({ actorId: adminUserId, action: 'ADMIN_COUPON_CREATED', entityType: 'Coupon', entityId: created.id });
    return created;
  }

  async updateCoupon(adminUserId: string, id: string, dto: AdminUpdateCouponDto) {
    const updated = await this.catalogRepo.updateCoupon(id, {
      ...(dto.discountType !== undefined ? { discountType: dto.discountType } : {}),
      ...(dto.value !== undefined ? { value: dto.value } : {}),
      ...(dto.maxDiscountPaise !== undefined ? { maxDiscountPaise: dto.maxDiscountPaise } : {}),
      ...(dto.minBookingPaise !== undefined ? { minBookingPaise: dto.minBookingPaise } : {}),
      ...(dto.applicableType !== undefined ? { applicableType: dto.applicableType } : {}),
      ...(dto.maxUses !== undefined ? { maxUses: dto.maxUses } : {}),
      ...(dto.perUserLimit !== undefined ? { perUserLimit: dto.perUserLimit } : {}),
      ...(dto.validFrom ? { validFrom: new Date(dto.validFrom) } : {}),
      ...(dto.validTo ? { validTo: new Date(dto.validTo) } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    });
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_COUPON_UPDATED',
      entityType: 'Coupon',
      entityId: id,
      metadata: { isActive: updated.isActive, value: updated.value },
    });
    return updated;
  }

  listGiftCards() {
    return this.catalogRepo.listGiftCards();
  }

  listBanners() {
    return this.catalogRepo.listBanners();
  }

  async createBanner(adminUserId: string, dto: AdminBannerDto) {
    const created = await this.catalogRepo.createBanner({
      title: sanitizePlainText(dto.title),
      subtitle: dto.subtitle ? sanitizePlainText(dto.subtitle) : null,
      imageKey: sanitizePlainText(dto.imageKey),
      targetUrl: dto.targetUrl.trim(),
      sortOrder: dto.sortOrder ?? 0,
      isActive: dto.isActive ?? true,
    });
    await this.audit.record({ actorId: adminUserId, action: 'ADMIN_BANNER_CREATED', entityType: 'ContentBanner', entityId: created.id });
    return created;
  }

  async deleteBanner(adminUserId: string, id: string) {
    const deleted = await this.catalogRepo.deleteBanner(id);
    await this.audit.record({ actorId: adminUserId, action: 'ADMIN_BANNER_SOFT_DELETED', entityType: 'ContentBanner', entityId: id });
    return deleted;
  }

  listSettings() {
    return this.catalogRepo.listSettings();
  }

  async updateSettings(adminUserId: string, settings: Record<string, unknown>) {
    const existing = await this.catalogRepo.listSettings();
    const prevMap = new Map(existing.map((e) => [e.key, e.value]));
    const results = [];
    const changes: Record<string, { before: unknown; after: unknown }> = {};
    for (const [key, value] of Object.entries(settings)) {
      const cleanKey = sanitizePlainText(key);
      const saved = await this.catalogRepo.upsertSetting(cleanKey, value, adminUserId);
      results.push(saved);
      changes[cleanKey] = { before: prevMap.get(cleanKey) ?? null, after: value };
    }
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_SETTINGS_UPDATED',
      entityType: 'AdminSetting',
      entityId: 'global',
      metadata: { keys: Object.keys(changes), changes },
    });
    return results;
  }

  listCitiesWithAreas() {
    return this.catalogRepo.listCitiesWithAreas();
  }

  async createCity(adminUserId: string, dto: AdminCityDto) {
    const created = await this.catalogRepo.createCity({
      name: sanitizePlainText(dto.name),
      slug: sanitizePlainText(dto.slug).toLowerCase(),
      isActive: dto.isActive ?? true,
    });
    await this.audit.record({ actorId: adminUserId, action: 'ADMIN_CITY_CREATED', entityType: 'City', entityId: created.id });
    return created;
  }

  async createArea(adminUserId: string, dto: AdminAreaDto) {
    const created = await this.catalogRepo.createArea({
      cityId: dto.cityId,
      name: sanitizePlainText(dto.name),
      slug: sanitizePlainText(dto.slug).toLowerCase(),
    });
    await this.audit.record({ actorId: adminUserId, action: 'ADMIN_AREA_CREATED', entityType: 'Area', entityId: created.id });
    return created;
  }

  listAmenities() {
    return this.catalogRepo.listAmenities();
  }

  async createAmenity(adminUserId: string, dto: AdminAmenityDto) {
    const created = await this.catalogRepo.createAmenity({
      code: sanitizePlainText(dto.code).toLowerCase(),
      label: sanitizePlainText(dto.label),
      icon: sanitizePlainText(dto.icon),
      category: dto.category ? sanitizePlainText(dto.category) : 'Services and conveniences',
      sortOrder: dto.sortOrder ?? 0,
    });
    await this.audit.record({ actorId: adminUserId, action: 'ADMIN_AMENITY_CREATED', entityType: 'Amenity', entityId: created.id });
    return created;
  }
}
