import { Injectable, NotFoundException } from '@nestjs/common';
import type { PropertyAvailabilityResponse, RatePlanType } from '@letgethome/types';
import { computeAvailabilityWindow, rangesOverlap } from './availability.helpers.js';
import { AvailabilityRepository } from './availability.repository.js';
import type { AvailabilityQueryDto } from './dto/availability.dto.js';

@Injectable()
export class AvailabilityService {
  constructor(private readonly repo: AvailabilityRepository) {}

  async getPropertyAvailability(slugOrId: string, query: AvailabilityQueryDto): Promise<PropertyAvailabilityResponse> {
    const [property, settings] = await Promise.all([
      this.repo.findActivePropertyWithRooms(slugOrId),
      this.repo.getAvailabilitySettings(),
    ]);
    if (!property) {
      throw new NotFoundException('Property not found');
    }

    const window = computeAvailabilityWindow({
      type: query.type,
      startAt: query.startAt,
      hours: query.hours,
      checkInDate: query.checkInDate,
      checkOutDate: query.checkOutDate,
      cleaningBufferMinutes: settings.cleaningBufferMinutes,
      dailyCheckinTime: property.checkinTime ?? settings.dailyCheckinTime,
      dailyCheckoutTime: property.checkoutTime ?? settings.dailyCheckoutTime,
    });

    const minGuests = query.guests ?? 1;
    const candidateRooms = property.rooms.filter((r) => r.maxGuests >= minGuests);
    const { bookings, blocks } = await this.repo.findConflictsForRooms(
      candidateRooms.map((r) => r.id),
      window.startAt,
      window.bufferEndAt,
    );

    const availableRooms = candidateRooms
      .filter((room) => {
        const hasBookingConflict = bookings.some(
          (b) => b.roomId === room.id && rangesOverlap(window.startAt, window.bufferEndAt, b.startAt, b.bufferEndAt),
        );
        const hasBlockConflict = blocks.some(
          (bl) => bl.roomId === room.id && rangesOverlap(window.startAt, window.bufferEndAt, bl.startAt, bl.endAt),
        );
        return !hasBookingConflict && !hasBlockConflict;
      })
      .map((room) => {
        const ratePlans = room.ratePlans
          .filter((rp) => {
            if (rp.type !== query.type) return false;
            if (!rp.activeDays.includes(window.istDayOfWeek)) return false;
            if (query.type === 'HOURLY' && query.hours && rp.slotHours && rp.slotHours !== query.hours) {
              return false;
            }
            return true;
          })
          .map((rp) => ({
            id: rp.id,
            type: rp.type as RatePlanType,
            slotHours: rp.slotHours,
            minHours: rp.minHours,
            pricePaise: rp.pricePaise,
          }));
        return {
          roomId: room.id,
          name: room.name,
          roomType: room.roomType,
          maxGuests: room.maxGuests,
          ratePlans,
        };
      })
      .filter((room) => room.ratePlans.length > 0);

    return {
      propertyId: property.id,
      referenceCode: property.referenceCode,
      window: {
        startAt: window.startAt.toISOString(),
        endAt: window.endAt.toISOString(),
        bufferEndAt: window.bufferEndAt.toISOString(),
        cleaningBufferMinutes: settings.cleaningBufferMinutes,
      },
      availableRooms,
    };
  }
}
