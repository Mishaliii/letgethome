import { ConflictException, Injectable } from '@nestjs/common';
import type { RatePlanType } from '@letgethome/types';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AdminOpsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardStats() {
    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const [todayAgg, pendingOwnersCount, pendingPropertiesCount, pendingCallbacksCount, ledgerSum] =
      await Promise.all([
        this.prisma.client.booking.aggregate({
          where: { createdAt: { gte: startOfToday }, status: { in: ['CONFIRMED', 'COMPLETED'] } },
          _count: { id: true },
          _sum: { totalAmountPaise: true },
        }),
        this.prisma.client.ownerProfile.count({ where: { status: 'PENDING' } }),
        this.prisma.client.property.count({ where: { status: 'PENDING_REVIEW' } }),
        this.prisma.client.callback.count({ where: { status: 'NEW' } }),
        this.prisma.client.ledgerEntry.aggregate({ _sum: { amountPaise: true } }),
      ]);

    const unsettled = Number(ledgerSum._sum.amountPaise ?? 0n);
    return {
      todayBookingsCount: todayAgg._count.id,
      todayRevenuePaise: todayAgg._sum.totalAmountPaise ?? 0,
      pendingOwnersCount,
      pendingPropertiesCount,
      pendingCallbacksCount,
      unsettledPayoutPaise: Math.max(0, unsettled),
    };
  }

  listOwners() {
    return this.prisma.client.ownerProfile.findMany({
      include: {
        user: { select: { id: true, email: true, name: true, phone: true } },
        documents: { orderBy: { createdAt: 'desc' } },
        _count: { select: { properties: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  listProperties() {
    return this.prisma.client.property.findMany({
      include: {
        city: { select: { id: true, name: true, slug: true } },
        area: { select: { id: true, name: true, slug: true } },
        owner: { select: { id: true, businessName: true, status: true } },
        documents: { select: { id: true, docType: true, storageKey: true, status: true } },
        photos: { select: { id: true, url: true }, orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 1 },
        rooms: {
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            roomType: true,
            ratePlans: { where: { isActive: true }, select: { id: true, type: true, slotHours: true, pricePaise: true } },
          },
        },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  findGuestByEmail(email: string) {
    return this.prisma.client.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  }

  findRoomAndPlan(roomId: string, ratePlanId: string) {
    return this.prisma.client.ratePlan.findFirst({
      where: { id: ratePlanId, roomId, isActive: true },
      include: { room: { include: { property: true } } },
    });
  }

  async getBookingSettings() {
    const keys = ['gst_rate_bps', 'commission_bps', 'cleaning_buffer_minutes', 'daily_checkin_time', 'daily_checkout_time'];
    const rows = await this.prisma.client.adminSetting.findMany({ where: { key: { in: keys } } });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      gstRateBps: Number(map.get('gst_rate_bps') ?? 1200),
      commissionBps: Number(map.get('commission_bps') ?? 1500),
      cleaningBufferMinutes: Number(map.get('cleaning_buffer_minutes') ?? 60),
      dailyCheckinTime: String(map.get('daily_checkin_time') ?? '12:00'),
      dailyCheckoutTime: String(map.get('daily_checkout_time') ?? '11:00'),
    };
  }

  async createConfirmedManualBooking(params: {
    referenceCode: string;
    guestId: string;
    roomId: string;
    ratePlanId: string;
    bookingType: RatePlanType;
    startAt: Date;
    endAt: Date;
    bufferEndAt: Date;
    baseAmountPaise: number;
    gstPaise: number;
    totalAmountPaise: number;
    commissionPaise: number;
  }) {
    try {
      return await this.prisma.client.$transaction(async (tx) => {
        await tx.booking.updateMany({
          where: { roomId: params.roomId, status: 'HELD', holdExpiresAt: { lte: new Date() } },
          data: { status: 'CANCELLED' },
        });
        const booking = await tx.booking.create({
          data: { ...params, status: 'CONFIRMED', discountPaise: 0, walletUsedPaise: 0 },
        });
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            provider: 'ADMIN_MANUAL',
            providerOrderId: `manual_${booking.id}`,
            providerPaymentId: `manual_pay_${booking.id}`,
            amountPaise: params.totalAmountPaise,
            status: 'CAPTURED',
          },
        });
        return booking;
      });
    } catch (err: unknown) {
      if (
        (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2004') ||
        (err instanceof Error && err.message.includes('23P01'))
      ) {
        throw new ConflictException('Room is not available for the requested time slot');
      }
      throw err;
    }
  }

  findBookingForRefund(bookingId: string) {
    return this.prisma.client.booking.findUnique({
      where: { id: bookingId },
      include: {
        room: { include: { property: true } },
        payments: { where: { status: 'CAPTURED' }, take: 1, orderBy: { createdAt: 'desc' } },
      },
    });
  }

  async recordManualRefund(params: {
    bookingId: string;
    paymentId: string;
    amountPaise: number;
    reason: string;
    cancelBooking: boolean;
  }) {
    return this.prisma.client.$transaction(async (tx) => {
      const refund = await tx.refund.create({
        data: {
          bookingId: params.bookingId,
          paymentId: params.paymentId,
          amountPaise: params.amountPaise,
          status: 'PROCESSED',
          providerRefundId: `admin_ref_${Date.now()}`,
          reason: params.reason,
        },
      });
      if (params.cancelBooking) {
        await tx.booking.update({ where: { id: params.bookingId }, data: { status: 'CANCELLED' } });
      }
      return refund;
    });
  }

  listPayouts() {
    return this.prisma.client.payout.findMany({
      include: { owner: { select: { businessName: true, user: { select: { email: true } } } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async runPayoutBatch(adminUserId: string) {
    const grouped = await this.prisma.client.ledgerEntry.groupBy({
      by: ['ownerId'],
      _sum: { amountPaise: true },
    });
    const eligible = grouped.filter((g) => (g._sum.amountPaise ?? 0n) > 0n);
    if (eligible.length === 0) return [];

    return this.prisma.client.$transaction(async (tx) => {
      const created = [];
      for (const row of eligible) {
        const total = row._sum.amountPaise!;
        const payout = await tx.payout.create({
          data: { ownerId: row.ownerId, totalPaise: total, status: 'PENDING', createdBy: adminUserId },
        });
        await tx.ledgerEntry.create({
          data: {
            ownerId: row.ownerId,
            payoutId: payout.id,
            entryType: 'PAYOUT_DEBIT',
            amountPaise: -total,
            description: `Payout batch ${payout.id.slice(0, 8)} initiated`,
          },
        });
        created.push(payout);
      }
      return created;
    });
  }

  markPayoutPaid(id: string, referenceNo: string) {
    return this.prisma.client.payout.update({
      where: { id },
      data: { status: 'PAID', referenceNo, paidAt: new Date() },
    });
  }

  listUsers() {
    return this.prisma.client.user.findMany({
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        ownerProfile: { select: { id: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  setUserActive(userId: string, isActive: boolean) {
    return this.prisma.client.user.update({ where: { id: userId }, data: { isActive } });
  }

  listAuditLogs() {
    return this.prisma.client.auditLog.findMany({
      include: { actor: { select: { email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 120,
    });
  }

  listChatSessions() {
    return this.prisma.client.chatSession.findMany({
      include: {
        user: { select: { email: true, name: true } },
        messages: { orderBy: { createdAt: 'asc' }, take: 50 },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }
}
