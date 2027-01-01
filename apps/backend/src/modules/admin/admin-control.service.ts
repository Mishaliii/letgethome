import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  AdminFeaturedPropertyItem,
  AdminPaymentLedgerItem,
  AdminSystemStatusResponse,
  AdminUserDetailResponse,
  BookingStatus,
  OwnerStatus,
  UserRole,
} from '@letgethome/types';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { AuditService } from '../audit/audit.service.js';
import { isAdminOtpRequired } from '../auth/admin-auth.service.js';
import { resolveActiveMailerKind } from '../auth/mailer.interface.js';
import type { BookingCancelledEvent } from '../ledger/ledger.service.js';
import { AdminControlRepository } from './admin-control.repository.js';
import type {
  AdminAuditLogsQueryDto,
  AdminFeaturedOrderDto,
  AdminPaymentsLedgerQueryDto,
  AdminUsersQueryDto,
} from './dto/admin-control.dto.js';

@Injectable()
export class AdminControlService {
  constructor(
    private readonly repo: AdminControlRepository,
    private readonly audit: AuditService,
    private readonly events: EventEmitter2,
  ) {}

  listUsers(filters: AdminUsersQueryDto) {
    return this.repo.findUsers(filters);
  }

  async getUserDetail(userId: string): Promise<AdminUserDetailResponse> {
    const res = await this.repo.findUserDetail(userId);
    if (!res) throw new NotFoundException('User not found');
    const { user, activeSessionCount, recentBookings } = res;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      role: user.role as UserRole,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
      ownerProfile: user.ownerProfile
        ? { id: user.ownerProfile.id, status: user.ownerProfile.status as OwnerStatus }
        : null,
      activeSessionCount,
      walletBalancePaise: Number(user.wallet?.balancePaise ?? 0n),
      bookingsCount: user._count.bookings,
      recentBookings: recentBookings.map((b) => ({
        id: b.id,
        referenceCode: b.referenceCode,
        status: b.status as BookingStatus,
        totalAmountPaise: b.totalAmountPaise,
        startAt: b.startAt.toISOString(),
        propertyName: b.room.property.name,
      })),
    };
  }

  async assertNotLastActiveAdmin(targetUserId: string, targetRole: string, willRemoveAdminPrivilege: boolean) {
    if (targetRole !== 'ADMIN' || !willRemoveAdminPrivilege) return;
    const activeCount = await this.repo.countActiveAdmins();
    if (activeCount <= 1) {
      throw new BadRequestException('The last active admin cannot be suspended or demoted');
    }
    const detail = await this.repo.findUserDetail(targetUserId);
    if (!detail) throw new NotFoundException('User not found');
    if (detail.user.isActive && activeCount <= 1) {
      throw new BadRequestException('The last active admin cannot be suspended or demoted');
    }
  }

  async revokeUserSessions(adminUserId: string, targetUserId: string, reason?: string) {
    const detail = await this.repo.findUserDetail(targetUserId);
    if (!detail) throw new NotFoundException('User not found');
    const revokedCount = await this.repo.revokeAllUserTokens(targetUserId);
    const cleanReason = reason ? sanitizePlainText(reason).slice(0, 300) : 'Forced admin sign-out';
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_USER_SESSIONS_REVOKED',
      entityType: 'User',
      entityId: targetUserId,
      metadata: { reason: cleanReason, revokedCount },
    });
    return { userId: targetUserId, revokedCount };
  }

  async setUserRole(adminUserId: string, targetUserId: string, role: UserRole, reason?: string) {
    if (targetUserId === adminUserId && role !== 'ADMIN') {
      throw new BadRequestException('You cannot remove your own admin role');
    }
    const detail = await this.repo.findUserDetail(targetUserId);
    if (!detail) throw new NotFoundException('User not found');
    await this.assertNotLastActiveAdmin(targetUserId, detail.user.role, role !== 'ADMIN');
    const updated = await this.repo.updateUserRoleAndRevoke(targetUserId, role);
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_USER_ROLE_UPDATED',
      entityType: 'User',
      entityId: targetUserId,
      metadata: {
        previousRole: detail.user.role,
        nextRole: role,
        reason: reason ? sanitizePlainText(reason).slice(0, 300) : undefined,
      },
    });
    return updated;
  }

  async cancelBooking(adminUserId: string, bookingId: string, reason: string) {
    const booking = await this.repo.findBookingForStatusChange(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== 'HELD' && booking.status !== 'CONFIRMED') {
      throw new BadRequestException(`Cannot cancel booking in ${booking.status} status`);
    }
    const cleanReason = sanitizePlainText(reason).slice(0, 500);
    if (cleanReason.length < 3) throw new BadRequestException('Cancellation reason is required');

    const updated = await this.repo.updateBookingStatus(bookingId, 'CANCELLED');
    this.events.emit('booking.cancelled', {
      bookingId: booking.id,
      referenceCode: booking.referenceCode,
      ownerId: booking.room.property.ownerId,
      guestId: booking.guestId,
      wasConfirmed: booking.status === 'CONFIRMED',
      baseAmountPaise: booking.baseAmountPaise,
      commissionPaise: booking.commissionPaise,
      refundPaise: 0,
      totalAmountPaise: booking.totalAmountPaise,
      refundTo: 'ORIGINAL',
    } satisfies BookingCancelledEvent & { guestId: string; refundTo: 'ORIGINAL' | 'WALLET' });

    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_BOOKING_CANCELLED',
      entityType: 'Booking',
      entityId: bookingId,
      metadata: { previousStatus: booking.status, reason: cleanReason },
    });
    return updated;
  }

  async markBookingNoShow(adminUserId: string, bookingId: string, reason?: string) {
    const booking = await this.repo.findBookingForStatusChange(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.status !== 'CONFIRMED') {
      throw new BadRequestException(`Only CONFIRMED bookings can be marked NO_SHOW (current: ${booking.status})`);
    }
    const cleanReason = reason ? sanitizePlainText(reason).slice(0, 500) : 'Guest did not check in';
    const updated = await this.repo.updateBookingStatus(bookingId, 'NO_SHOW');
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_BOOKING_NO_SHOW',
      entityType: 'Booking',
      entityId: bookingId,
      metadata: { reason: cleanReason },
    });
    return updated;
  }

  async listPaymentsLedger(filters: AdminPaymentsLedgerQueryDto): Promise<AdminPaymentLedgerItem[]> {
    const { payments, refunds } = await this.repo.listPaymentsAndRefunds(filters);
    const items: AdminPaymentLedgerItem[] = [
      ...payments.map((p) => ({
        kind: 'PAYMENT' as const,
        id: p.id,
        bookingId: p.bookingId,
        bookingReferenceCode: p.booking?.referenceCode ?? null,
        propertyName: p.booking?.room.property.name ?? null,
        guestEmail: p.booking?.guest.email ?? null,
        provider: p.provider,
        providerRefId: p.providerPaymentId ?? p.providerOrderId,
        amountPaise: p.amountPaise,
        status: p.status,
        reason: null,
        createdAt: p.createdAt.toISOString(),
      })),
      ...refunds.map((r) => ({
        kind: 'REFUND' as const,
        id: r.id,
        bookingId: r.bookingId,
        bookingReferenceCode: r.booking?.referenceCode ?? null,
        propertyName: r.booking?.room.property.name ?? null,
        guestEmail: r.booking?.guest.email ?? null,
        provider: r.payment.provider,
        providerRefId: r.providerRefundId,
        amountPaise: -r.amountPaise,
        status: r.status,
        reason: r.reason,
        createdAt: r.createdAt.toISOString(),
      })),
    ];
    items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return items.slice(0, 150);
  }

  listAuditLogs(filters: AdminAuditLogsQueryDto) {
    return this.repo.findAuditLogs(filters);
  }

  async listFeaturedProperties(): Promise<AdminFeaturedPropertyItem[]> {
    const rows = await this.repo.listFeaturedCandidates();
    return rows.map((p) => ({
      id: p.id,
      referenceCode: p.referenceCode,
      name: p.name,
      cityName: p.city.name,
      areaName: p.area.name,
      verified: p.verified,
      featuredOrder: p.featuredOrder,
    }));
  }

  async updateFeaturedOrder(adminUserId: string, dto: AdminFeaturedOrderDto): Promise<AdminFeaturedPropertyItem[]> {
    const updated = await this.repo.setFeaturedOrder(dto.items);
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_FEATURED_ORDER_UPDATED',
      entityType: 'Property',
      entityId: 'featured',
      metadata: { count: dto.items.length },
    });
    return updated.map((p) => ({
      id: p.id,
      referenceCode: p.referenceCode,
      name: p.name,
      cityName: p.city.name,
      areaName: p.area.name,
      verified: p.verified,
      featuredOrder: p.featuredOrder,
    }));
  }

  async getSystemStatus(): Promise<AdminSystemStatusResponse> {
    const storageProvider =
      process.env.STORAGE_PROVIDER?.trim().toUpperCase() === 'S3' ? 'S3' : 'LOCAL';
    let storageWritable = true;
    if (storageProvider === 'LOCAL') {
      const baseDir = path.resolve(process.cwd(), process.env.LOCAL_STORAGE_DIR ?? './uploads');
      try {
        await fs.mkdir(baseDir, { recursive: true });
        await fs.access(baseDir, fs.constants.W_OK);
      } catch {
        storageWritable = false;
      }
    } else {
      storageWritable = Boolean(
        process.env.S3_BUCKET?.trim() &&
          process.env.S3_ACCESS_KEY_ID?.trim() &&
          process.env.S3_SECRET_ACCESS_KEY?.trim(),
      );
    }

    return {
      adminRequireOtp: isAdminOtpRequired(),
      adminOtpEmailConfigured: Boolean(process.env.ADMIN_OTP_EMAIL?.trim()),
      mailProvider: resolveActiveMailerKind(),
      adminAlertEmailConfigured: Boolean(process.env.ADMIN_ALERT_EMAIL?.trim()),
      storageProvider,
      storageWritable,
      nodeEnv: process.env.NODE_ENV ?? 'development',
    };
  }
}
