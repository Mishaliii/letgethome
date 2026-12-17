import { BadRequestException } from '@nestjs/common';
import type { RatePlanType } from '@letgethome/types';

export interface AvailabilityWindowInput {
  type: RatePlanType;
  startAt?: string;
  hours?: number;
  checkInDate?: string;
  checkOutDate?: string;
  cleaningBufferMinutes: number;
  dailyCheckinTime: string;
  dailyCheckoutTime: string;
}

export interface ComputedWindow {
  startAt: Date;
  endAt: Date;
  bufferEndAt: Date;
  istDayOfWeek: number;
}

function parseIstDateAndTime(dateStr: string, timeStr: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new BadRequestException('Date must be in YYYY-MM-DD format');
  }
  const normalizedTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '12:00';
  const parsed = new Date(`${dateStr}T${normalizedTime}:00+05:30`);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('Invalid check-in or check-out date');
  }
  return parsed;
}

export function computeAvailabilityWindow(input: AvailabilityWindowInput): ComputedWindow {
  let startAt: Date;
  let endAt: Date;

  if (input.type === 'HOURLY') {
    if (!input.startAt) {
      throw new BadRequestException('startAt is required for HOURLY availability');
    }
    startAt = new Date(input.startAt);
    if (Number.isNaN(startAt.getTime())) {
      throw new BadRequestException('Invalid startAt ISO timestamp');
    }
    const hours = input.hours ?? 3;
    if (hours < 1 || hours > 24) {
      throw new BadRequestException('hours must be between 1 and 24');
    }
    endAt = new Date(startAt.getTime() + hours * 3_600_000);
  } else {
    if (!input.checkInDate || !input.checkOutDate) {
      throw new BadRequestException('checkInDate and checkOutDate are required for DAILY availability');
    }
    startAt = parseIstDateAndTime(input.checkInDate, input.dailyCheckinTime);
    endAt = parseIstDateAndTime(input.checkOutDate, input.dailyCheckoutTime);
    if (endAt <= startAt) {
      throw new BadRequestException('checkOutDate must be after checkInDate');
    }
  }

  const bufferEndAt = new Date(endAt.getTime() + input.cleaningBufferMinutes * 60_000);
  const istDayOfWeek = new Date(startAt.getTime() + 330 * 60_000).getUTCDay();
  return { startAt, endAt, bufferEndAt, istDayOfWeek };
}

export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}
