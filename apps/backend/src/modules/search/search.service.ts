import { Injectable } from '@nestjs/common';
import { RatePlanType, type PropertyType, type SearchStayItem, type SearchStaysResponse } from '@letgethome/types';
import { computeAvailabilityWindow, rangesOverlap } from '../availability/availability.helpers.js';
import { SearchSortOption, type SearchStaysDto } from './dto/search.dto.js';
import { SearchRepository } from './search.repository.js';

@Injectable()
export class SearchService {
  constructor(private readonly repo: SearchRepository) {}

  async searchStays(dto: SearchStaysDto): Promise<SearchStaysResponse> {
    const hasCoords = dto.lat !== undefined && dto.lng !== undefined;
    const distanceMap = hasCoords
      ? await this.repo.findNearMeDistances(dto.lat!, dto.lng!, dto.radiusKm ?? 25)
      : null;

    if (distanceMap && distanceMap.size === 0) {
      return { items: [], total: 0, page: dto.page ?? 1, limit: dto.limit ?? 12 };
    }

    const candidates = await this.repo.findCandidates(
      dto,
      distanceMap ? Array.from(distanceMap.keys()) : undefined,
    );

    const hasWindow = Boolean(dto.startAt || (dto.checkInDate && dto.checkOutDate));
    const settings = hasWindow ? await this.repo.getSettings() : null;
    const allRoomIds = candidates.flatMap((p) => p.rooms.map((r) => r.id));

    let conflicts: {
      bookings: Array<{ roomId: string; startAt: Date; bufferEndAt: Date }>;
      blocks: Array<{ roomId: string; startAt: Date; endAt: Date }>;
    } = { bookings: [], blocks: [] };

    const windowByPropId = new Map<string, ReturnType<typeof computeAvailabilityWindow>>();
    if (hasWindow && settings) {
      let minStart: Date | null = null;
      let maxBufferEnd: Date | null = null;
      const mode = dto.type ?? (dto.checkInDate ? RatePlanType.DAILY : RatePlanType.HOURLY);

      for (const prop of candidates) {
        const w = computeAvailabilityWindow({
          type: mode,
          startAt: dto.startAt,
          hours: dto.hours,
          checkInDate: dto.checkInDate,
          checkOutDate: dto.checkOutDate,
          cleaningBufferMinutes: settings.cleaningBufferMinutes,
          dailyCheckinTime: prop.checkinTime ?? settings.dailyCheckinTime,
          dailyCheckoutTime: prop.checkoutTime ?? settings.dailyCheckoutTime,
        });
        windowByPropId.set(prop.id, w);
        if (!minStart || w.startAt < minStart) minStart = w.startAt;
        if (!maxBufferEnd || w.bufferEndAt > maxBufferEnd) maxBufferEnd = w.bufferEndAt;
      }

      if (minStart && maxBufferEnd) {
        conflicts = await this.repo.findConflicts(allRoomIds, minStart, maxBufferEnd);
      }
    }

    const filtered: Array<SearchStayItem & { sortPrice: number; createdAt: Date }> = [];
    for (const prop of candidates) {
      const propWindow = windowByPropId.get(prop.id);
      const matchingRooms = prop.rooms.filter((room) => {
        if (propWindow) {
          const bookingHit = conflicts.bookings.some(
            (b) => b.roomId === room.id && rangesOverlap(propWindow.startAt, propWindow.bufferEndAt, b.startAt, b.bufferEndAt),
          );
          const blockHit = conflicts.blocks.some(
            (bl) => bl.roomId === room.id && rangesOverlap(propWindow.startAt, propWindow.bufferEndAt, bl.startAt, bl.endAt),
          );
          if (bookingHit || blockHit) return false;
        }
        return room.ratePlans.some((rp) => {
          if (dto.type && rp.type !== dto.type) return false;
          if (propWindow && !rp.activeDays.includes(propWindow.istDayOfWeek)) return false;
          if (dto.minPricePaise !== undefined && rp.pricePaise < dto.minPricePaise) return false;
          if (dto.maxPricePaise !== undefined && rp.pricePaise > dto.maxPricePaise) return false;
          return true;
        });
      });

      if (matchingRooms.length === 0) continue;

      const plans = matchingRooms.flatMap((r) => r.ratePlans);
      const hourly = plans.filter((pl) => pl.type === 'HOURLY').map((pl) => pl.pricePaise);
      const daily = plans.filter((pl) => pl.type === 'DAILY').map((pl) => pl.pricePaise);
      const minHourlyPaise = hourly.length > 0 ? Math.min(...hourly) : null;
      const minDailyPaise = daily.length > 0 ? Math.min(...daily) : null;
      const sortPrice =
        dto.type === 'DAILY'
          ? (minDailyPaise ?? Number.MAX_SAFE_INTEGER)
          : (minHourlyPaise ?? minDailyPaise ?? Number.MAX_SAFE_INTEGER);

      const revCount = prop.reviews.length;
      const avgRating =
        revCount > 0 ? Math.round((prop.reviews.reduce((s, r) => s + r.rating, 0) / revCount) * 10) / 10 : 0;

      filtered.push({
        id: prop.id,
        referenceCode: prop.referenceCode,
        name: prop.name,
        type: prop.type as PropertyType,
        cityName: prop.city.name,
        areaName: prop.area.name,
        verified: prop.verified,
        coverPhotoUrl: prop.photos[0]?.url ?? null,
        minHourlyPaise,
        minDailyPaise,
        ...(revCount > 0 ? { reviewSummary: { averageRating: avgRating, count: revCount } } : {}),
        lat: prop.lat,
        lng: prop.lng,
        distanceKm: distanceMap ? (distanceMap.get(prop.id) ?? null) : null,
        sortPrice,
        createdAt: prop.createdAt,
      });
    }

    const sortMode = dto.sort ?? (hasCoords ? SearchSortOption.NEAREST : SearchSortOption.FEATURED);
    filtered.sort((a, b) => {
      if (sortMode === SearchSortOption.PRICE_ASC) return a.sortPrice - b.sortPrice;
      if (sortMode === SearchSortOption.PRICE_DESC) return b.sortPrice - a.sortPrice;
      if (sortMode === SearchSortOption.NEAREST) {
        return (a.distanceKm ?? Number.MAX_SAFE_INTEGER) - (b.distanceKm ?? Number.MAX_SAFE_INTEGER);
      }
      if (a.verified !== b.verified) return a.verified ? -1 : 1;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const page = dto.page ?? 1;
    const limit = dto.limit ?? 12;
    const total = filtered.length;
    const paged = filtered.slice((page - 1) * limit, page * limit).map(({ sortPrice: _sp, createdAt: _ca, ...item }) => item);

    return { items: paged, total, page, limit };
  }

  autocomplete(q?: string) {
    return this.repo.autocomplete(q);
  }
}
