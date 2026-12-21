import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class WishlistRepository {
  constructor(private readonly prisma: PrismaService) {}

  findActiveProperty(propertyId: string) {
    return this.prisma.client.property.findFirst({
      where: { id: propertyId, status: 'ACTIVE' },
      select: { id: true },
    });
  }

  saveWishlist(userId: string, propertyId: string) {
    return this.prisma.client.wishlist.upsert({
      where: { userId_propertyId: { userId, propertyId } },
      update: {},
      create: { userId, propertyId },
    });
  }

  removeWishlist(userId: string, propertyId: string) {
    return this.prisma.client.wishlist.deleteMany({
      where: { userId, propertyId },
    });
  }

  listWishlist(userId: string) {
    return this.prisma.client.wishlist.findMany({
      where: { userId, property: { status: 'ACTIVE' } },
      orderBy: { createdAt: 'desc' },
      include: {
        property: {
          select: {
            id: true,
            referenceCode: true,
            name: true,
            verified: true,
            city: { select: { name: true } },
            area: { select: { name: true } },
            photos: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
          },
        },
      },
    });
  }

  async recordRecentlyViewed(params: { userId: string | null; guestToken: string | null; propertyId: string }) {
    const existing = await this.prisma.client.recentlyViewed.findFirst({
      where: params.userId
        ? { userId: params.userId, propertyId: params.propertyId }
        : { guestToken: params.guestToken, propertyId: params.propertyId },
    });
    if (existing) {
      return this.prisma.client.recentlyViewed.update({
        where: { id: existing.id },
        data: { viewedAt: new Date() },
      });
    }
    return this.prisma.client.recentlyViewed.create({
      data: {
        userId: params.userId,
        guestToken: params.guestToken,
        propertyId: params.propertyId,
      },
    });
  }

  listRecentlyViewed(params: { userId: string | null; guestToken: string | null; limit: number }) {
    return this.prisma.client.recentlyViewed.findMany({
      where: params.userId
        ? { userId: params.userId, property: { status: 'ACTIVE' } }
        : { guestToken: params.guestToken, property: { status: 'ACTIVE' } },
      orderBy: { viewedAt: 'desc' },
      take: params.limit,
      include: {
        property: {
          select: {
            id: true,
            referenceCode: true,
            name: true,
            verified: true,
            city: { select: { name: true } },
            area: { select: { name: true } },
            photos: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true } },
          },
        },
      },
    });
  }
}
