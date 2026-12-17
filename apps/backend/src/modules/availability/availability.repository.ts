import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AvailabilityRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getAvailabilitySettings(): Promise<{
    cleaningBufferMinutes: number;
    dailyCheckinTime: string;
    dailyCheckoutTime: string;
  }> {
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

  findActivePropertyWithRooms(slugOrId: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    return this.prisma.client.property.findFirst({
      where: {
        status: 'ACTIVE',
        ...(isUuid ? { id: slugOrId } : { referenceCode: slugOrId }),
      },
      include: {
        rooms: {
          where: { isActive: true },
          include: { ratePlans: { where: { isActive: true } } },
        },
      },
    });
  }

  async findConflictsForRooms(roomIds: string[], windowStart: Date, windowBufferEnd: Date) {
    if (roomIds.length === 0) return { bookings: [], blocks: [] };
    const now = new Date();
    const [bookings, blocks] = await Promise.all([
      this.prisma.client.booking.findMany({
        where: {
          roomId: { in: roomIds },
          startAt: { lt: windowBufferEnd },
          bufferEndAt: { gt: windowStart },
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
          startAt: { lt: windowBufferEnd },
          endAt: { gt: windowStart },
        },
        select: { roomId: true, startAt: true, endAt: true },
      }),
    ]);
    return { bookings, blocks };
  }
}
