import { Injectable } from '@nestjs/common';
import type { AutocompleteResponse } from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { SearchStaysDto } from './dto/search.dto.js';

@Injectable()
export class SearchRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings() {
    const rows = await this.prisma.client.adminSetting.findMany({
      where: { key: { in: ['cleaning_buffer_minutes', 'daily_checkin_time', 'daily_checkout_time'] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      cleaningBufferMinutes: Number(map.get('cleaning_buffer_minutes') ?? 60),
      dailyCheckinTime: String(map.get('daily_checkin_time') ?? '12:00'),
      dailyCheckoutTime: String(map.get('daily_checkout_time') ?? '11:00'),
    };
  }

  async findNearMeDistances(lat: number, lng: number, radiusKm: number): Promise<Map<string, number>> {
    const rows = await this.prisma.client.$queryRaw<Array<{ id: string; distance_km: number }>>`
      SELECT id, distance_km FROM (
        SELECT
          p.id,
          (6371.0 * acos(LEAST(1.0, GREATEST(-1.0,
            cos(radians(${lat})) * cos(radians(p.lat)) * cos(radians(p.lng) - radians(${lng}))
            + sin(radians(${lat})) * sin(radians(p.lat))
          )))) AS distance_km
        FROM properties p
        WHERE p.status = 'ACTIVE'
      ) sub
      WHERE distance_km <= ${radiusKm}
      ORDER BY distance_km ASC
    `;
    return new Map(rows.map((r) => [r.id, Math.round(Number(r.distance_km) * 100) / 100]));
  }

  findCandidates(dto: SearchStaysDto, allowedPropertyIds?: string[]) {
    const amenityCodes = dto.amenities
      ? dto.amenities.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    const q = dto.q?.trim();

    return this.prisma.client.property.findMany({
      where: {
        status: 'ACTIVE',
        ...(allowedPropertyIds ? { id: { in: allowedPropertyIds } } : {}),
        ...(dto.propertyType ? { type: dto.propertyType } : {}),
        ...(dto.verifiedOnly ? { verified: true } : {}),
        ...(dto.starClass !== undefined ? { starClass: dto.starClass, starClassConfirmed: true } : {}),
        ...(dto.minBedrooms !== undefined ? { bedrooms: { gte: dto.minBedrooms } } : {}),
        ...(dto.collection ? { collections: { some: { collection: { slug: dto.collection, isActive: true } } } } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: 'insensitive' } },
                { addressLine: { contains: q, mode: 'insensitive' } },
                { city: { name: { contains: q, mode: 'insensitive' } } },
                { area: { name: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
        ...(amenityCodes.length > 0
          ? { AND: amenityCodes.map((code) => ({ amenities: { some: { amenity: { code } } } })) }
          : {}),
      },
      include: {
        city: true,
        area: true,
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        amenities: {
          include: { amenity: true },
          orderBy: { amenity: { sortOrder: 'asc' } },
        },
        reviews: { where: { isHidden: false }, select: { rating: true } },
        rooms: {
          where: { isActive: true, ...(dto.guests ? { maxGuests: { gte: dto.guests } } : {}) },
          include: { ratePlans: { where: { isActive: true } } },
        },
      },
    });
  }

  async findConflicts(roomIds: string[], startAt: Date, bufferEndAt: Date) {
    if (roomIds.length === 0) return { bookings: [], blocks: [] };
    const now = new Date();
    const [bookings, blocks] = await Promise.all([
      this.prisma.client.booking.findMany({
        where: {
          roomId: { in: roomIds },
          startAt: { lt: bufferEndAt },
          bufferEndAt: { gt: startAt },
          OR: [
            { status: 'CONFIRMED' },
            { status: 'HELD', holdExpiresAt: null },
            { status: 'HELD', holdExpiresAt: { gt: now } },
          ],
        },
        select: { roomId: true, startAt: true, bufferEndAt: true },
      }),
      this.prisma.client.roomBlock.findMany({
        where: {
          roomId: { in: roomIds },
          startAt: { lt: bufferEndAt },
          endAt: { gt: startAt },
        },
        select: { roomId: true, startAt: true, endAt: true },
      }),
    ]);
    return { bookings, blocks };
  }

  async autocomplete(q?: string): Promise<AutocompleteResponse> {
    const term = q?.trim() ?? '';
    const [cities, areas] = await Promise.all([
      this.prisma.client.city.findMany({
        where: {
          isActive: true,
          ...(term ? { name: { contains: term, mode: 'insensitive' } } : {}),
        },
        take: 8,
        orderBy: { name: 'asc' },
      }),
      this.prisma.client.area.findMany({
        where: {
          city: { isActive: true },
          ...(term
            ? {
                OR: [
                  { name: { contains: term, mode: 'insensitive' } },
                  { city: { name: { contains: term, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
        include: { city: true },
        take: 10,
        orderBy: { name: 'asc' },
      }),
    ]);

    return {
      cities: cities.map((c) => ({ id: c.id, name: c.name, slug: c.slug })),
      areas: areas.map((a) => ({
        id: a.id,
        name: a.name,
        slug: a.slug,
        cityName: a.city.name,
        citySlug: a.city.slug,
      })),
    };
  }
}
