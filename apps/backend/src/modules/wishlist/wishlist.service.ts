import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import crypto from 'node:crypto';
import type { RecentlyViewedItem, WishlistItem } from '@letgethome/types';
import { WishlistRepository } from './wishlist.repository.js';

const RECENTLY_VIEWED_CAP = 10;

@Injectable()
export class WishlistService {
  constructor(private readonly repo: WishlistRepository) {}

  async addToWishlist(userId: string, propertyId: string): Promise<{ saved: true; propertyId: string }> {
    const prop = await this.repo.findActiveProperty(propertyId);
    if (!prop) throw new NotFoundException('Active property not found');
    await this.repo.saveWishlist(userId, propertyId);
    return { saved: true, propertyId };
  }

  async removeFromWishlist(userId: string, propertyId: string): Promise<{ removed: true }> {
    await this.repo.removeWishlist(userId, propertyId);
    return { removed: true };
  }

  async listWishlist(userId: string): Promise<WishlistItem[]> {
    const rows = await this.repo.listWishlist(userId);
    return rows.map((r) => ({
      propertyId: r.propertyId,
      createdAt: r.createdAt.toISOString(),
      property: {
        id: r.property.id,
        referenceCode: r.property.referenceCode,
        name: r.property.name,
        cityName: r.property.city.name,
        areaName: r.property.area.name,
        verified: r.property.verified,
        coverPhotoUrl: r.property.photos[0]?.url ?? null,
      },
    }));
  }

  async recordRecentlyViewed(
    propertyId: string,
    userId: string | null,
    guestToken?: string,
  ): Promise<{ recorded: true; guestToken: string | null }> {
    const prop = await this.repo.findActiveProperty(propertyId);
    if (!prop) throw new NotFoundException('Active property not found');
    const resolvedGuestToken = userId ? null : guestToken?.trim() || crypto.randomBytes(20).toString('hex');
    await this.repo.recordRecentlyViewed({
      userId,
      guestToken: resolvedGuestToken,
      propertyId,
    });
    return { recorded: true, guestToken: resolvedGuestToken };
  }

  async listRecentlyViewed(userId: string | null, guestToken?: string): Promise<RecentlyViewedItem[]> {
    if (!userId && !guestToken?.trim()) {
      throw new BadRequestException('Sign in or provide x-guest-token header');
    }
    const rows = await this.repo.listRecentlyViewed({
      userId,
      guestToken: userId ? null : guestToken!.trim(),
      limit: RECENTLY_VIEWED_CAP,
    });
    return rows.map((r) => ({
      propertyId: r.propertyId,
      viewedAt: r.viewedAt.toISOString(),
      property: {
        id: r.property.id,
        referenceCode: r.property.referenceCode,
        name: r.property.name,
        cityName: r.property.city.name,
        areaName: r.property.area.name,
        verified: r.property.verified,
        coverPhotoUrl: r.property.photos[0]?.url ?? null,
      },
    }));
  }
}
