import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { RatePlanType } from '@letgethome/types';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class BookingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findRoomAndPlan(roomId: string, ratePlanId: string) {
    return this.prisma.client.ratePlan.findFirst({
      where: { id: ratePlanId, roomId, isActive: true },
      include: { room: { include: { property: true } } },
    });
  }

  async getCouponAndWallet(couponCode?: string, guestId?: string) {
    const coupon = couponCode
      ? await this.prisma.client.coupon.findUnique({ where: { code: couponCode.trim().toUpperCase() } })
      : null;
    const [userUses, wallet] = await Promise.all([
      coupon && guestId
        ? this.prisma.client.couponRedemption.count({ where: { couponId: coupon.id, userId: guestId } })
        : Promise.resolve(0),
      guestId
        ? this.prisma.client.wallet.findUnique({ where: { userId: guestId } })
        : Promise.resolve(null),
    ]);
    return {
      coupon,
      userUses,
      walletBalancePaise: wallet ? Number(wallet.balancePaise) : 0,
    };
  }

  async getBookingSettings() {
    const keys = [
      'gst_rate_bps',
      'commission_bps',
      'hold_window_minutes',
      'cleaning_buffer_minutes',
      'daily_checkin_time',
      'daily_checkout_time',
      'cancellation_policy',
    ];
    const rows = await this.prisma.client.adminSetting.findMany({ where: { key: { in: keys } } });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const cancelCfg = (map.get('cancellation_policy') ?? {}) as {
      hourlyFreeBeforeMinutes?: number;
      dailyFreeBeforeMinutes?: number;
      lateRefundBps?: number;
    };

    return {
      gstRateBps: Number(map.get('gst_rate_bps') ?? 1200),
      commissionBps: Number(map.get('commission_bps') ?? 1500),
      holdWindowMinutes: Number(map.get('hold_window_minutes') ?? 10),
      cleaningBufferMinutes: Number(map.get('cleaning_buffer_minutes') ?? 60),
      dailyCheckinTime: String(map.get('daily_checkin_time') ?? '12:00'),
      dailyCheckoutTime: String(map.get('daily_checkout_time') ?? '11:00'),
      hourlyFreeBeforeMinutes: Number(cancelCfg.hourlyFreeBeforeMinutes ?? 120),
      dailyFreeBeforeMinutes: Number(cancelCfg.dailyFreeBeforeMinutes ?? 1440),
      lateRefundBps: Number(cancelCfg.lateRefundBps ?? 0),
    };
  }

  findIdempotencyKey(key: string) {
    return this.prisma.client.idempotencyKey.findUnique({ where: { key } });
  }

  async createHeldBookingWithIdempotency(params: {
    referenceCode: string;
    guestId: string;
    roomId: string;
    ratePlanId: string;
    bookingType: RatePlanType;
    startAt: Date;
    endAt: Date;
    bufferEndAt: Date;
    baseAmountPaise: number;
    discountPaise: number;
    walletUsedPaise: number;
    gstPaise: number;
    totalAmountPaise: number;
    commissionPaise: number;
    couponId: string | null;
    couponMaxUses: number | null;
    holdExpiresAt: Date;
    idempKey: string;
    requestHash: string;
  }) {
    try {
      return await this.prisma.client.$transaction(async (tx) => {
        const now = new Date();
        await tx.booking.updateMany({
          where: { roomId: params.roomId, status: 'HELD', holdExpiresAt: { lte: now } },
          data: { status: 'CANCELLED' },
        });

        const blockConflict = await tx.roomBlock.findFirst({
          where: { roomId: params.roomId, startAt: { lt: params.bufferEndAt }, endAt: { gt: params.startAt } },
        });
        if (blockConflict) {
          throw new ConflictException('Room is blocked by owner for this time range');
        }

        if (params.couponId) {
          const updatedCoupon = await tx.coupon.updateMany({
            where: {
              id: params.couponId,
              isActive: true,
              ...(params.couponMaxUses !== null ? { usedCount: { lt: params.couponMaxUses } } : {}),
            },
            data: { usedCount: { increment: 1 } },
          });
          if (updatedCoupon.count === 0) {
            throw new BadRequestException('Coupon usage limit reached');
          }
        }

        if (params.walletUsedPaise > 0) {
          const debited = await tx.wallet.updateMany({
            where: { userId: params.guestId, balancePaise: { gte: BigInt(params.walletUsedPaise) } },
            data: { balancePaise: { decrement: BigInt(params.walletUsedPaise) } },
          });
          if (debited.count === 0) {
            throw new BadRequestException('Insufficient wallet balance');
          }
        }

        const created = await tx.booking.create({
          data: {
            referenceCode: params.referenceCode,
            guestId: params.guestId,
            roomId: params.roomId,
            ratePlanId: params.ratePlanId,
            bookingType: params.bookingType,
            status: 'HELD',
            startAt: params.startAt,
            endAt: params.endAt,
            bufferEndAt: params.bufferEndAt,
            baseAmountPaise: params.baseAmountPaise,
            discountPaise: params.discountPaise,
            walletUsedPaise: params.walletUsedPaise,
            gstPaise: params.gstPaise,
            totalAmountPaise: params.totalAmountPaise,
            commissionPaise: params.commissionPaise,
            couponId: params.couponId,
            holdExpiresAt: params.holdExpiresAt,
          },
        });

        if (params.couponId && params.discountPaise > 0) {
          await tx.couponRedemption.create({
            data: {
              couponId: params.couponId,
              userId: params.guestId,
              bookingId: created.id,
              discountPaise: params.discountPaise,
            },
          });
        }

        if (params.walletUsedPaise > 0) {
          const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId: params.guestId } });
          await tx.walletLedger.create({
            data: {
              walletId: wallet.id,
              entryType: 'BOOKING_DEBIT',
              amountPaise: BigInt(-params.walletUsedPaise),
              referenceType: 'BOOKING',
              referenceId: created.id,
              description: `Wallet credit applied to ${params.referenceCode}`,
            },
          });
        }

        await tx.idempotencyKey.create({
          data: {
            key: params.idempKey,
            scope: 'BOOKING_CREATE',
            requestHash: params.requestHash,
            responseStatus: 201,
            responseBody: created as unknown as Prisma.InputJsonValue,
          },
        });

        return created;
      });
    } catch (err) {
      const msg = String(err);
      if (msg.includes('23P01') || msg.includes('bookings_no_overlap_excl')) {
        throw new ConflictException('Room is no longer available for this slot');
      }
      throw err;
    }
  }

  expireHeldBookingIfDue(bookingId: string) {
    return this.prisma.client.booking.updateMany({
      where: { id: bookingId, status: 'HELD', holdExpiresAt: { lte: new Date() } },
      data: { status: 'CANCELLED' },
    });
  }

  findGuestBookings(guestId: string) {
    return this.prisma.client.booking.findMany({
      where: { guestId },
      include: {
        room: {
          include: {
            property: {
              include: {
                city: true,
                area: true,
                photos: { orderBy: { sortOrder: 'asc' }, take: 1 },
              },
            },
          },
        },
        review: { select: { id: true, rating: true, comment: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  findBookingWithProperty(bookingId: string) {
    return this.prisma.client.booking.findUnique({
      where: { id: bookingId },
      include: {
        room: {
          include: {
            property: {
              include: {
                owner: true,
                city: true,
                area: true,
                photos: { orderBy: { sortOrder: 'asc' }, take: 1 },
              },
            },
          },
        },
        review: { select: { id: true, rating: true, comment: true, createdAt: true } },
      },
    });
  }

  async cancelBookingWithIdempotency(
    bookingId: string,
    idempKey: string,
    requestHash: string,
    responseBody: Record<string, unknown>,
  ) {
    return this.prisma.client.$transaction(async (tx) => {
      const updated = await tx.booking.update({ where: { id: bookingId }, data: { status: 'CANCELLED' } });
      await tx.idempotencyKey.create({
        data: {
          key: idempKey,
          scope: 'BOOKING_CANCEL',
          requestHash,
          responseStatus: 200,
          responseBody: responseBody as Prisma.InputJsonValue,
        },
      });
      return updated;
    });
  }

  completeBooking(bookingId: string) {
    return this.prisma.client.booking.update({
      where: { id: bookingId },
      data: { status: 'COMPLETED' },
    });
  }

  updateGuestId(bookingId: string, guestIdType: string, guestIdNumber: string) {
    return this.prisma.client.booking.update({
      where: { id: bookingId },
      data: { guestIdType, guestIdNumber },
    });
  }
}
