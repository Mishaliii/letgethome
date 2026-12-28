import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  BookingStatus,
  OwnerBookingItem,
  OwnerEarningsBreakdown,
  OwnerOverviewResponse,
  OwnerPayoutItem,
  OwnerStatus,
  RatePlanType,
} from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  buildOwnerChecklist,
  buildOwnerNotifications,
  maskBankAccount,
  maskEmailAddress,
  resolveOwnerStage,
} from './owner-overview.helper.js';

@Injectable()
export class OwnerOverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async readTaxAndCommissionRates(): Promise<{ commissionBps: number; gstRateBps: number }> {
    const rows = await this.prisma.client.adminSetting.findMany({
      where: { key: { in: ['commission_bps', 'gst_rate_bps'] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const commissionBps = Number(map.get('commission_bps') ?? 1500);
    const gstRateBps = Number(map.get('gst_rate_bps') ?? 1200);
    return {
      commissionBps: Number.isFinite(commissionBps) ? commissionBps : 1500,
      gstRateBps: Number.isFinite(gstRateBps) ? gstRateBps : 1200,
    };
  }

  async getEarningsSummary(
    ownerId: string,
    payouts: OwnerPayoutItem[],
  ): Promise<OwnerEarningsBreakdown> {
    const [rates, agg] = await Promise.all([
      this.readTaxAndCommissionRates(),
      this.prisma.client.booking.aggregate({
        where: {
          room: { property: { ownerId } },
          status: { in: ['CONFIRMED', 'COMPLETED'] },
        },
        _sum: {
          baseAmountPaise: true,
          discountPaise: true,
          gstPaise: true,
          commissionPaise: true,
          totalAmountPaise: true,
        },
      }),
    ]);

    const grossPaise = Number(agg._sum.baseAmountPaise ?? 0) - Number(agg._sum.discountPaise ?? 0);
    const gstPaise = Number(agg._sum.gstPaise ?? 0);
    const commissionPaise = Number(agg._sum.commissionPaise ?? 0);
    const netPaise = Math.max(0, grossPaise - commissionPaise);
    const pendingPayoutPaise = payouts
      .filter((p) => p.status === 'PENDING')
      .reduce((s, p) => s + p.totalPaise, 0);
    const paidPayoutPaise = payouts
      .filter((p) => p.status === 'PAID')
      .reduce((s, p) => s + p.totalPaise, 0);

    return {
      grossPaise,
      commissionPaise,
      gstPaise,
      netPaise,
      pendingPayoutPaise,
      paidPayoutPaise,
      commissionBps: rates.commissionBps,
      gstRateBps: rates.gstRateBps,
    };
  }

  async getOverview(userId: string): Promise<OwnerOverviewResponse> {
    const owner = await this.prisma.client.ownerProfile.findUnique({
      where: { userId },
      include: {
        user: true,
        documents: { orderBy: { createdAt: 'desc' } },
        properties: {
          include: { rooms: { select: { id: true } } },
          orderBy: { updatedAt: 'desc' },
        },
      },
    });
    if (!owner) throw new NotFoundException('Owner profile not found');

    const maskedBank = maskBankAccount(owner.bankAccountJson);
    const profileComplete = Boolean(
      owner.user.name.trim().length >= 2 &&
        owner.user.phone?.trim() &&
        owner.businessName.trim().length >= 2 &&
        maskedBank?.accountLast4 &&
        maskedBank?.ifsc,
    );
    const kycSubmitted = owner.documents.length > 0;
    const kycVerified = owner.documents.some((d) => d.status === 'VERIFIED');
    const ownerStatus = owner.status as OwnerStatus;

    const now = new Date();
    const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const dayEnd = new Date(dayStart.getTime() + 86_400_000);
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

    const [bookings, unansweredReviews] = await Promise.all([
      this.prisma.client.booking.findMany({
        where: { room: { property: { ownerId: owner.id } } },
        include: {
          guest: { select: { name: true, email: true } },
          room: { include: { property: { select: { id: true, name: true } } } },
        },
        orderBy: { startAt: 'asc' },
        take: 150,
      }),
      this.prisma.client.review.count({
        where: { property: { ownerId: owner.id }, ownerReply: null, isHidden: false },
      }),
    ]);

    const todayCheckIns = bookings.filter(
      (b) => (b.status === 'CONFIRMED' || b.status === 'COMPLETED') && b.startAt >= dayStart && b.startAt < dayEnd,
    ).length;
    const todayCheckOuts = bookings.filter(
      (b) => (b.status === 'CONFIRMED' || b.status === 'COMPLETED') && b.endAt >= dayStart && b.endAt < dayEnd,
    ).length;
    const upcomingRows = bookings.filter((b) => (b.status === 'CONFIRMED' || b.status === 'HELD') && b.endAt >= now);
    const monthBookings = bookings.filter(
      (b) => (b.status === 'CONFIRMED' || b.status === 'COMPLETED') && b.createdAt >= monthStart,
    );
    const monthGrossPaise = monthBookings.reduce((s, b) => s + (b.baseAmountPaise - b.discountPaise), 0);
    const monthNetEarningsPaise = monthBookings.reduce(
      (s, b) => s + Math.max(0, b.baseAmountPaise - b.discountPaise - b.commissionPaise),
      0,
    );

    const activeProps = owner.properties.filter((p) => p.status === 'ACTIVE');
    const totalRooms = activeProps.reduce((s, p) => s + Math.max(1, p.rooms.length), 0);
    const occupiedTodayRooms = new Set(
      bookings
        .filter((b) => (b.status === 'CONFIRMED' || b.status === 'COMPLETED') && b.startAt < dayEnd && b.endAt > dayStart)
        .map((b) => b.roomId),
    ).size;
    const occupancyPercent = totalRooms > 0 ? Math.min(100, Math.round((occupiedTodayRooms / totalRooms) * 100)) : 0;

    const pendingActions: Array<{ id: string; label: string; href: string }> = [];
    if (!profileComplete) pendingActions.push({ id: 'pa-prof', label: 'Complete business & payout details', href: '/owner/profile' });
    if (!kycSubmitted) pendingActions.push({ id: 'pa-kyc', label: 'Upload KYC ownership documents', href: '/owner/documents' });
    const rejectedProps = owner.properties.filter((p) => p.status === 'DRAFT' && Boolean(p.rejectionReason));
    if (rejectedProps.length > 0) pendingActions.push({ id: 'pa-rej', label: `Fix & resubmit ${rejectedProps.length} rejected stay(s)`, href: '/owner/properties' });
    if (unansweredReviews > 0) pendingActions.push({ id: 'pa-rev', label: `Reply to ${unansweredReviews} guest review(s)`, href: '/owner/reviews' });

    const stage = resolveOwnerStage({ ownerStatus, profileComplete, kycSubmitted, properties: owner.properties });
    const checklist = buildOwnerChecklist({ ownerStatus, profileComplete, kycSubmitted, properties: owner.properties });
    const notifications = buildOwnerNotifications({
      ownerStatus,
      rejectionReason: owner.rejectionReason,
      docs: owner.documents,
      properties: owner.properties,
      bookings: [...bookings].reverse().map((b) => ({
        id: b.id,
        referenceCode: b.referenceCode,
        status: b.status,
        createdAt: b.createdAt,
        propertyName: b.room.property.name,
      })),
    });

    const upcomingList: OwnerBookingItem[] = upcomingRows.slice(0, 6).map((b) => ({
      id: b.id,
      referenceCode: b.referenceCode,
      status: b.status as BookingStatus,
      bookingType: b.bookingType as RatePlanType,
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      totalAmountPaise: b.totalAmountPaise,
      commissionPaise: b.commissionPaise,
      guestName: b.guest.name,
      guestEmail: maskEmailAddress(b.guest.email),
      propertyId: b.room.property.id,
      propertyName: b.room.property.name,
      roomName: b.room.name,
    }));

    return {
      stage,
      ownerStatus,
      rejectionReason: owner.rejectionReason,
      profileComplete,
      kycSubmitted,
      kycVerified,
      checklist,
      metrics: {
        todayCheckIns,
        todayCheckOuts,
        upcomingBookings: upcomingRows.length,
        monthGrossPaise,
        monthNetEarningsPaise,
        occupancyPercent,
        pendingActionsCount: pendingActions.length,
        activePropertiesCount: activeProps.length,
        pendingPropertiesCount: owner.properties.filter((p) => p.status === 'PENDING_REVIEW').length,
        rejectedPropertiesCount: rejectedProps.length,
      },
      upcomingList,
      pendingActions,
      notifications,
    };
  }
}
