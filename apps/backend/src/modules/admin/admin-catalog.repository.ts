import { Injectable } from '@nestjs/common';
import { BookingStatus } from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AdminCatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  listCoupons() {
    return this.prisma.client.coupon.findMany({ orderBy: { validTo: 'desc' } });
  }

  createCoupon(data: {
    code: string;
    discountType: 'PERCENT' | 'FLAT_PAISE';
    value: number;
    maxDiscountPaise?: number | null;
    minBookingPaise?: number;
    applicableType?: 'HOURLY' | 'DAILY' | null;
    maxUses?: number | null;
    perUserLimit?: number;
    validFrom: Date;
    validTo: Date;
    isActive?: boolean;
  }) {
    return this.prisma.client.coupon.create({ data });
  }

  updateCoupon(
    id: string,
    data: {
      discountType?: 'PERCENT' | 'FLAT_PAISE';
      value?: number;
      maxDiscountPaise?: number | null;
      minBookingPaise?: number;
      applicableType?: 'HOURLY' | 'DAILY' | null;
      maxUses?: number | null;
      perUserLimit?: number;
      validFrom?: Date;
      validTo?: Date;
      isActive?: boolean;
    },
  ) {
    return this.prisma.client.coupon.update({ where: { id }, data });
  }

  listGiftCards() {
    return this.prisma.client.giftCard.findMany({
      include: { purchaser: { select: { email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  listBanners() {
    return this.prisma.client.contentBanner.findMany({
      where: { deletedAt: null },
      orderBy: { sortOrder: 'asc' },
    });
  }

  createBanner(data: {
    title: string;
    subtitle?: string | null;
    imageKey: string;
    targetUrl: string;
    sortOrder?: number;
    isActive?: boolean;
  }) {
    return this.prisma.client.contentBanner.create({ data });
  }

  updateBanner(
    id: string,
    data: Partial<{
      title: string;
      subtitle: string | null;
      imageKey: string;
      targetUrl: string;
      sortOrder: number;
      isActive: boolean;
    }>,
  ) {
    return this.prisma.client.contentBanner.update({ where: { id }, data });
  }

  deleteBanner(id: string) {
    return this.prisma.client.contentBanner.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
    });
  }

  listSettings() {
    return this.prisma.client.adminSetting.findMany({ orderBy: { key: 'asc' } });
  }

  upsertSetting(key: string, value: unknown, updatedBy: string) {
    return this.prisma.client.adminSetting.upsert({
      where: { key },
      create: { key, value: value as object, updatedBy },
      update: { value: value as object, updatedBy },
    });
  }

  listCitiesWithAreas() {
    return this.prisma.client.city.findMany({
      include: { areas: { orderBy: { name: 'asc' } } },
      orderBy: { name: 'asc' },
    });
  }

  createCity(data: { name: string; slug: string; isActive?: boolean }) {
    return this.prisma.client.city.create({ data });
  }

  updateCity(id: string, data: Partial<{ name: string; slug: string; isActive: boolean }>) {
    return this.prisma.client.city.update({ where: { id }, data });
  }

  createArea(data: { cityId: string; name: string; slug: string }) {
    return this.prisma.client.area.create({ data });
  }

  listAmenities() {
    return this.prisma.client.amenity.findMany({ orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }] });
  }

  createAmenity(data: { code: string; label: string; icon: string; category?: string; sortOrder?: number }) {
    return this.prisma.client.amenity.create({ data });
  }

  listBookings(filters?: { status?: BookingStatus; q?: string; from?: Date; to?: Date }) {
    const q = filters?.q?.trim();
    return this.prisma.client.booking.findMany({
      where: {
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.from ? { startAt: { gte: filters.from } } : {}),
        ...(filters?.to ? { startAt: { lte: filters.to } } : {}),
        ...(q
          ? {
              OR: [
                { referenceCode: { contains: q, mode: 'insensitive' } },
                { guest: { email: { contains: q, mode: 'insensitive' } } },
                { guest: { name: { contains: q, mode: 'insensitive' } } },
                { room: { property: { name: { contains: q, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      include: {
        guest: { select: { id: true, name: true, email: true } },
        room: { select: { id: true, name: true, property: { select: { id: true, name: true, referenceCode: true } } } },
        refunds: { select: { id: true, amountPaise: true, status: true, reason: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
  }
}
