import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import crypto from 'node:crypto';
import type {
  BookingResponse,
  BookingStatus,
  CancelBookingResponse,
  QuoteResponse,
  RatePlanType,
  UserRole,
} from '@letgethome/types';
import { computeAvailabilityWindow } from '../availability/availability.helpers.js';
import { evaluateCoupon } from '../coupons/coupons.helpers.js';
import { JOB_QUEUE, type JobQueue } from '../jobs/job-queue.interface.js';
import type { BookingCompletedEvent } from '../rewards/rewards.module.js';
import { BookingsRepository } from './bookings.repository.js';
import type { QuoteRequestBodyDto } from './dto/booking.dto.js';

@Injectable()
export class BookingsService implements OnModuleInit {
  constructor(
    private readonly repo: BookingsRepository,
    private readonly events: EventEmitter2,
    @Inject(JOB_QUEUE) private readonly jobQueue: JobQueue,
  ) {}

  onModuleInit(): void {
    this.jobQueue.registerHandler('HOLD_EXPIRY', async (payload) => {
      const bookingId = typeof payload.bookingId === 'string' ? payload.bookingId : '';
      if (bookingId) await this.repo.expireHeldBookingIfDue(bookingId);
    });
  }

  private toBookingResponse(b: {
    id: string;
    referenceCode: string;
    status: string;
    roomId: string;
    bookingType: string;
    startAt: Date | string;
    endAt: Date | string;
    bufferEndAt: Date | string;
    baseAmountPaise: number;
    discountPaise: number;
    walletUsedPaise: number;
    gstPaise: number;
    totalAmountPaise: number;
    holdExpiresAt: Date | string | null;
  }): BookingResponse {
    return {
      id: b.id,
      referenceCode: b.referenceCode,
      status: b.status as BookingStatus,
      roomId: b.roomId,
      bookingType: b.bookingType as RatePlanType,
      startAt: new Date(b.startAt).toISOString(),
      endAt: new Date(b.endAt).toISOString(),
      bufferEndAt: new Date(b.bufferEndAt).toISOString(),
      baseAmountPaise: b.baseAmountPaise,
      discountPaise: b.discountPaise,
      walletUsedPaise: b.walletUsedPaise,
      gstPaise: b.gstPaise,
      totalAmountPaise: b.totalAmountPaise,
      holdExpiresAt: b.holdExpiresAt ? new Date(b.holdExpiresAt).toISOString() : null,
    };
  }

  private async calculateQuoteInternal(dto: QuoteRequestBodyDto, guestId?: string) {
    const plan = await this.repo.findRoomAndPlan(dto.roomId, dto.ratePlanId);
    if (!plan || !plan.room.isActive || plan.room.property.status !== 'ACTIVE') {
      throw new NotFoundException('Active room or rate plan not found');
    }
    if (plan.type !== dto.type) throw new BadRequestException('Rate plan type mismatch');

    const settings = await this.repo.getBookingSettings();
    const effectiveHours = dto.type === 'HOURLY' ? (dto.hours ?? plan.slotHours ?? 3) : undefined;
    if (dto.type === 'HOURLY' && plan.slotHours && effectiveHours !== plan.slotHours) {
      throw new BadRequestException(`Rate plan requires ${plan.slotHours} hours`);
    }

    const window = computeAvailabilityWindow({
      type: dto.type,
      startAt: dto.startAt,
      hours: effectiveHours,
      checkInDate: dto.checkInDate,
      checkOutDate: dto.checkOutDate,
      cleaningBufferMinutes: settings.cleaningBufferMinutes,
      dailyCheckinTime: plan.room.property.checkinTime ?? settings.dailyCheckinTime,
      dailyCheckoutTime: plan.room.property.checkoutTime ?? settings.dailyCheckoutTime,
    });

    if (!plan.activeDays.includes(window.istDayOfWeek)) {
      throw new BadRequestException('Rate plan is not active on the selected day');
    }

    let baseAmountPaise = plan.pricePaise;
    if (dto.type === 'DAILY') {
      const checkInMidnight = Date.parse(`${dto.checkInDate}T00:00:00Z`);
      const checkOutMidnight = Date.parse(`${dto.checkOutDate}T00:00:00Z`);
      const nights = Math.max(1, Math.round((checkOutMidnight - checkInMidnight) / 86_400_000));
      baseAmountPaise = plan.pricePaise * nights;
    }

    // 1. Coupon first
    let discountPaise = 0;
    let couponId: string | null = null;
    let couponMaxUses: number | null = null;
    const { coupon, userUses, walletBalancePaise } = await this.repo.getCouponAndWallet(dto.couponCode, guestId);

    if (dto.couponCode?.trim()) {
      const check = evaluateCoupon(coupon, dto.couponCode, baseAmountPaise, dto.type, userUses);
      if (!check.valid) throw new BadRequestException(check.reason ?? 'Invalid coupon');
      discountPaise = check.discountPaise;
      couponId = coupon!.id;
      couponMaxUses = coupon!.maxUses;
    }

    // 2. GST on discounted room amount
    const taxablePaise = Math.max(0, baseAmountPaise - discountPaise);
    const gstPaise = Math.round((taxablePaise * settings.gstRateBps) / 10_000);
    const afterTaxPaise = taxablePaise + gstPaise;

    // 3. Wallet second
    const walletUsedPaise = dto.useWallet && guestId ? Math.min(walletBalancePaise, afterTaxPaise) : 0;
    const commissionPaise = Math.round((baseAmountPaise * settings.commissionBps) / 10_000);
    const totalAmountPaise = Math.max(0, afterTaxPaise - walletUsedPaise);

    return {
      settings,
      window,
      baseAmountPaise,
      discountPaise,
      walletUsedPaise,
      gstPaise,
      commissionPaise,
      totalAmountPaise,
      couponId,
      couponMaxUses,
    };
  }

  async getQuote(dto: QuoteRequestBodyDto, guestId?: string): Promise<QuoteResponse> {
    const calc = await this.calculateQuoteInternal(dto, guestId);
    return {
      roomId: dto.roomId,
      ratePlanId: dto.ratePlanId,
      bookingType: dto.type,
      startAt: calc.window.startAt.toISOString(),
      endAt: calc.window.endAt.toISOString(),
      bufferEndAt: calc.window.bufferEndAt.toISOString(),
      baseAmountPaise: calc.baseAmountPaise,
      discountPaise: calc.discountPaise,
      walletUsedPaise: calc.walletUsedPaise,
      gstRateBps: calc.settings.gstRateBps,
      gstPaise: calc.gstPaise,
      totalAmountPaise: calc.totalAmountPaise,
    };
  }

  async createBooking(guestId: string, idempotencyKey: string | undefined, dto: QuoteRequestBodyDto): Promise<BookingResponse> {
    if (!idempotencyKey?.trim()) throw new BadRequestException('Idempotency-Key header is required');

    const scopedKey = `booking:create:${guestId}:${idempotencyKey.trim()}`;
    const requestHash = crypto.createHash('sha256').update(JSON.stringify(dto)).digest('hex');
    const existingKey = await this.repo.findIdempotencyKey(scopedKey);
    if (existingKey) {
      if (existingKey.requestHash !== requestHash) {
        throw new ConflictException('Idempotency-Key reused with a different request payload');
      }
      return this.toBookingResponse(existingKey.responseBody as unknown as Parameters<typeof this.toBookingResponse>[0]);
    }

    const calc = await this.calculateQuoteInternal(dto, guestId);
    const holdExpiresAt = new Date(Date.now() + calc.settings.holdWindowMinutes * 60_000);
    const referenceCode = `LGH-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const created = await this.repo.createHeldBookingWithIdempotency({
      referenceCode,
      guestId,
      roomId: dto.roomId,
      ratePlanId: dto.ratePlanId,
      bookingType: dto.type,
      startAt: calc.window.startAt,
      endAt: calc.window.endAt,
      bufferEndAt: calc.window.bufferEndAt,
      baseAmountPaise: calc.baseAmountPaise,
      discountPaise: calc.discountPaise,
      walletUsedPaise: calc.walletUsedPaise,
      gstPaise: calc.gstPaise,
      totalAmountPaise: calc.totalAmountPaise,
      commissionPaise: calc.commissionPaise,
      couponId: calc.couponId,
      couponMaxUses: calc.couponMaxUses,
      holdExpiresAt,
      idempKey: scopedKey,
      requestHash,
    });

    await this.jobQueue.enqueue('HOLD_EXPIRY', { bookingId: created.id }, holdExpiresAt);
    return this.toBookingResponse(created);
  }

  listMyBookings(guestId: string) {
    return this.repo.findGuestBookings(guestId);
  }

  async getBooking(guestId: string, bookingId: string) {
    const booking = await this.repo.findBookingWithProperty(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.guestId !== guestId) throw new ForbiddenException('Not your booking');
    return booking;
  }

  async cancelBooking(
    guestId: string,
    bookingId: string,
    idempotencyKey?: string,
    refundTo: 'ORIGINAL' | 'WALLET' = 'ORIGINAL',
  ): Promise<CancelBookingResponse> {
    if (!idempotencyKey?.trim()) throw new BadRequestException('Idempotency-Key header is required');

    const scopedKey = `booking:cancel:${guestId}:${bookingId}:${idempotencyKey.trim()}`;
    const requestHash = crypto.createHash('sha256').update(`${bookingId}:${refundTo}`).digest('hex');
    const existing = await this.repo.findIdempotencyKey(scopedKey);
    if (existing) return existing.responseBody as unknown as CancelBookingResponse;

    const booking = await this.repo.findBookingWithProperty(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.guestId !== guestId) throw new ForbiddenException('Not your booking');
    if (booking.status !== 'HELD' && booking.status !== 'CONFIRMED') {
      throw new BadRequestException(`Cannot cancel booking in status ${booking.status}`);
    }

    const settings = await this.repo.getBookingSettings();
    const freeBeforeMinutes =
      booking.bookingType === 'HOURLY' ? settings.hourlyFreeBeforeMinutes : settings.dailyFreeBeforeMinutes;
    const freeCancellation = (booking.startAt.getTime() - Date.now()) / 60_000 >= freeBeforeMinutes;
    const wasConfirmed = booking.status === 'CONFIRMED';

    const refundPaise = !wasConfirmed
      ? 0
      : freeCancellation
        ? booking.totalAmountPaise
        : Math.round((booking.totalAmountPaise * settings.lateRefundBps) / 10_000);

    const responseBody: CancelBookingResponse = {
      bookingId: booking.id,
      status: 'CANCELLED' as BookingStatus,
      refundPaise,
      freeCancellation,
      refundTo,
    };

    await this.repo.cancelBookingWithIdempotency(
      booking.id,
      scopedKey,
      requestHash,
      responseBody as unknown as Record<string, unknown>,
    );

    this.events.emit('booking.cancelled', {
      bookingId: booking.id,
      referenceCode: booking.referenceCode,
      ownerId: booking.room.property.ownerId,
      guestId: booking.guestId,
      wasConfirmed,
      baseAmountPaise: booking.baseAmountPaise,
      commissionPaise: booking.commissionPaise,
      refundPaise,
      totalAmountPaise: booking.totalAmountPaise,
      walletUsedPaise: freeCancellation ? booking.walletUsedPaise : 0,
      refundTo,
    });

    return responseBody;
  }

  async completeBooking(actorUserId: string, actorRole: UserRole, bookingId: string) {
    const booking = await this.repo.findBookingWithProperty(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (actorRole === 'OWNER' && booking.room.property.owner.userId !== actorUserId) {
      throw new ForbiddenException('You do not own this property');
    }
    if (booking.status !== 'CONFIRMED') {
      throw new BadRequestException(`Only CONFIRMED bookings can be completed (current: ${booking.status})`);
    }
    const updated = await this.repo.completeBooking(bookingId);
    this.events.emit('booking.completed', {
      bookingId: booking.id,
      referenceCode: booking.referenceCode,
      guestId: booking.guestId,
      totalAmountPaise: booking.totalAmountPaise + booking.walletUsedPaise,
    } satisfies BookingCompletedEvent);
    return updated;
  }

  async captureGuestId(guestId: string, bookingId: string, guestIdType: string, guestIdNumber: string) {
    const booking = await this.repo.findBookingWithProperty(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.guestId !== guestId) throw new ForbiddenException('Not your booking');
    if (booking.status !== 'CONFIRMED' && booking.status !== 'COMPLETED') {
      throw new BadRequestException('Guest ID can only be recorded after booking confirmation');
    }
    return this.repo.updateGuestId(bookingId, guestIdType, guestIdNumber);
  }
}
