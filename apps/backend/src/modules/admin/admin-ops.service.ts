import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import crypto from 'node:crypto';
import type { BookingStatus } from '@letgethome/types';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { AuditService } from '../audit/audit.service.js';
import { computeAvailabilityWindow } from '../availability/availability.helpers.js';
import type { BookingCancelledEvent, BookingConfirmedEvent } from '../ledger/ledger.service.js';
import { AdminCatalogRepository } from './admin-catalog.repository.js';
import { AdminOpsRepository } from './admin-ops.repository.js';
import type {
  AdminManualBookingDto,
  AdminRefundDto,
} from './dto/admin-ops.dto.js';

@Injectable()
export class AdminOpsService {
  constructor(
    private readonly opsRepo: AdminOpsRepository,
    private readonly catalogRepo: AdminCatalogRepository,
    private readonly audit: AuditService,
    private readonly events: EventEmitter2,
  ) {}

  getDashboard() {
    return this.opsRepo.getDashboardStats();
  }

  listOwners() {
    return this.opsRepo.listOwners();
  }

  listProperties() {
    return this.opsRepo.listProperties();
  }

  listBookings(status?: BookingStatus) {
    return this.catalogRepo.listBookings(status);
  }

  async createManualBooking(adminUserId: string, dto: AdminManualBookingDto) {
    const guest = await this.opsRepo.findGuestByEmail(dto.guestEmail);
    if (!guest) throw new NotFoundException(`No user registered with email ${dto.guestEmail}`);

    const plan = await this.opsRepo.findRoomAndPlan(dto.roomId, dto.ratePlanId);
    if (!plan || !plan.room.isActive || plan.room.property.status !== 'ACTIVE') {
      throw new NotFoundException('Active room or rate plan not found');
    }
    if (plan.type !== dto.type) throw new BadRequestException('Rate plan type mismatch');

    const settings = await this.opsRepo.getBookingSettings();
    const effectiveHours = dto.type === 'HOURLY' ? (dto.hours ?? plan.slotHours ?? 3) : undefined;
    const window = computeAvailabilityWindow({
      type: dto.type,
      startAt: dto.startAt,
      hours: effectiveHours,
      checkInDate: dto.checkInDate,
      checkOutDate: dto.checkOutDate,
      dailyCheckinTime: plan.room.property.checkinTime ?? settings.dailyCheckinTime,
      dailyCheckoutTime: plan.room.property.checkoutTime ?? settings.dailyCheckoutTime,
      cleaningBufferMinutes: settings.cleaningBufferMinutes,
    });

    let baseAmountPaise = plan.pricePaise;
    if (dto.type === 'DAILY') {
      const checkInMidnight = Date.parse(`${dto.checkInDate}T00:00:00Z`);
      const checkOutMidnight = Date.parse(`${dto.checkOutDate}T00:00:00Z`);
      const nights = Math.max(1, Math.round((checkOutMidnight - checkInMidnight) / 86_400_000));
      baseAmountPaise = plan.pricePaise * nights;
    }
    const gstPaise = Math.round((baseAmountPaise * settings.gstRateBps) / 10000);
    const totalAmountPaise = baseAmountPaise + gstPaise;
    const commissionPaise = Math.round((baseAmountPaise * settings.commissionBps) / 10000);
    const referenceCode = `BK-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const booking = await this.opsRepo.createConfirmedManualBooking({
      referenceCode,
      guestId: guest.id,
      roomId: dto.roomId,
      ratePlanId: dto.ratePlanId,
      bookingType: dto.type,
      startAt: window.startAt,
      endAt: window.endAt,
      bufferEndAt: window.bufferEndAt,
      baseAmountPaise,
      gstPaise,
      totalAmountPaise,
      commissionPaise,
    });

    this.events.emit('booking.confirmed', {
      bookingId: booking.id,
      referenceCode: booking.referenceCode,
      ownerId: plan.room.property.ownerId,
      baseAmountPaise,
      commissionPaise,
    } satisfies BookingConfirmedEvent);

    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_MANUAL_BOOKING',
      entityType: 'Booking',
      entityId: booking.id,
      metadata: { guestEmail: guest.email, totalAmountPaise },
    });
    return booking;
  }

  async refundBooking(adminUserId: string, bookingId: string, dto: AdminRefundDto) {
    const booking = await this.opsRepo.findBookingForRefund(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    const payment = booking.payments[0];
    if (!payment) throw new BadRequestException('No captured payment found for this booking');
    if (dto.amountPaise > booking.totalAmountPaise) {
      throw new BadRequestException('Refund cannot exceed total paid booking amount');
    }

    const cancelBooking = dto.cancelBooking ?? true;
    const refund = await this.opsRepo.recordManualRefund({
      bookingId: booking.id,
      paymentId: payment.id,
      amountPaise: dto.amountPaise,
      reason: sanitizePlainText(dto.reason),
      cancelBooking,
    });

    if (cancelBooking) {
      this.events.emit('booking.cancelled', {
        bookingId: booking.id,
        referenceCode: booking.referenceCode,
        ownerId: booking.room.property.ownerId,
        guestId: booking.guestId,
        wasConfirmed: true,
        baseAmountPaise: booking.baseAmountPaise,
        commissionPaise: booking.commissionPaise,
        refundPaise: dto.amountPaise,
        totalAmountPaise: booking.totalAmountPaise,
        refundTo: dto.refundTo,
      } satisfies BookingCancelledEvent & { guestId: string; refundTo: 'ORIGINAL' | 'WALLET' });
    }

    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_BOOKING_REFUND',
      entityType: 'Booking',
      entityId: booking.id,
      metadata: { amountPaise: dto.amountPaise, refundTo: dto.refundTo, reason: sanitizePlainText(dto.reason) },
    });
    return refund;
  }

  async listPayouts() {
    const rows = await this.opsRepo.listPayouts();
    return rows.map((p) => ({
      ...p,
      totalPaise: Number(p.totalPaise),
    }));
  }

  async runPayouts(adminUserId: string) {
    const created = await this.opsRepo.runPayoutBatch(adminUserId);
    if (created.length > 0) {
      await this.audit.record({
        actorId: adminUserId,
        action: 'ADMIN_PAYOUT_BATCH_RUN',
        entityType: 'Payout',
        entityId: created[0].id,
        metadata: { count: created.length },
      });
    }
    return created.map((p) => ({ ...p, totalPaise: Number(p.totalPaise) }));
  }

  async markPayoutPaid(adminUserId: string, payoutId: string, referenceNo: string) {
    const updated = await this.opsRepo.markPayoutPaid(payoutId, sanitizePlainText(referenceNo));
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_PAYOUT_PAID',
      entityType: 'Payout',
      entityId: payoutId,
      metadata: { referenceNo: sanitizePlainText(referenceNo) },
    });
    return { ...updated, totalPaise: Number(updated.totalPaise) };
  }

  listUsers() {
    return this.opsRepo.listUsers();
  }

  async setUserStatus(adminUserId: string, userId: string, isActive: boolean) {
    const updated = await this.opsRepo.setUserActive(userId, isActive);
    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_USER_STATUS_UPDATED',
      entityType: 'User',
      entityId: userId,
      metadata: { isActive },
    });
    return updated;
  }

  listAuditLogs() {
    return this.opsRepo.listAuditLogs();
  }

  listChatSessions() {
    return this.opsRepo.listChatSessions();
  }
}
