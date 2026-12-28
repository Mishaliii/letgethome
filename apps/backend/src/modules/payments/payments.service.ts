import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import crypto from 'node:crypto';
import type { PaymentConfigResponse, PaymentOrderResponse } from '@letgethome/types';
import type { BookingCancelledEvent, BookingConfirmedEvent } from '../ledger/ledger.service.js';
import { isDemoPaymentsAllowed } from './payment-mode.util.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from './payment-provider.interface.js';
import { PaymentsRepository } from './payments.repository.js';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly repo: PaymentsRepository,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
    private readonly events: EventEmitter2,
  ) {}

  getConfig(): PaymentConfigResponse {
    return {
      provider: this.provider.providerName,
      demoPaymentsEnabled: isDemoPaymentsAllowed(this.provider.providerName),
    };
  }

  async createOrder(guestId: string, bookingId: string): Promise<PaymentOrderResponse> {
    const booking = await this.repo.findBookingForOrder(bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.guestId !== guestId) throw new ForbiddenException('Not your booking');
    if (booking.status !== 'HELD') {
      throw new BadRequestException(`Cannot pay for booking in status ${booking.status}`);
    }
    if (booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) {
      throw new BadRequestException('Booking hold has expired');
    }

    const { providerOrderId } = await this.provider.createOrder(
      booking.totalAmountPaise,
      booking.referenceCode,
    );
    const payment = await this.repo.createPayment({
      bookingId: booking.id,
      provider: this.provider.providerName,
      providerOrderId,
      amountPaise: booking.totalAmountPaise,
    });

    return {
      paymentId: payment.id,
      bookingId: booking.id,
      provider: payment.provider,
      providerOrderId,
      amountPaise: payment.amountPaise,
      currency: 'INR',
      ...(isDemoPaymentsAllowed(this.provider.providerName)
        ? { mockSuccessUrl: `/api/v1/payments/mock/success/${providerOrderId}` }
        : {}),
    };
  }

  async completeMockPayment(providerOrderId: string) {
    if (!isDemoPaymentsAllowed(this.provider.providerName)) {
      throw new BadRequestException(
        'Mock payment endpoint is disabled unless DEMO_PAYMENTS=true in MOCK mode without Razorpay keys',
      );
    }
    const payment = await this.repo.findPaymentByOrderId(providerOrderId);
    if (!payment || !payment.booking) throw new NotFoundException('Payment order not found');
    if (payment.status === 'CAPTURED') {
      return { ok: true, bookingId: payment.bookingId, status: 'CONFIRMED' };
    }

    const providerPaymentId = `mock_pay_${crypto.randomUUID()}`;
    await this.repo.capturePaymentAndConfirmBooking({
      paymentId: payment.id,
      bookingId: payment.booking.id,
      providerPaymentId,
      rawPayload: { mock: true, providerOrderId },
    });

    this.events.emit('booking.confirmed', {
      bookingId: payment.booking.id,
      referenceCode: payment.booking.referenceCode,
      ownerId: payment.booking.room.property.ownerId,
      baseAmountPaise: payment.booking.baseAmountPaise,
      commissionPaise: payment.booking.commissionPaise,
    } satisfies BookingConfirmedEvent);

    return { ok: true, bookingId: payment.booking.id, status: 'CONFIRMED' };
  }

  async handleWebhook(rawBody: Buffer, signature: string, eventId?: string) {
    if (!this.provider.verifyWebhookSignature(rawBody, signature)) {
      throw new UnauthorizedException('Invalid payment webhook signature');
    }

    const body = JSON.parse(rawBody.toString('utf8')) as {
      event?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
    };
    const entity = body.payload?.payment?.entity;
    if (!entity?.order_id || !entity?.id) {
      throw new BadRequestException('Webhook payload missing order_id or payment id');
    }

    const idempKey = `webhook:${eventId || `${entity.order_id}:${entity.id}`}`;
    const existing = await this.repo.findIdempotencyKey(idempKey);
    if (existing) {
      return existing.responseBody;
    }

    const payment = await this.repo.findPaymentByOrderId(entity.order_id);
    if (!payment || !payment.booking) throw new NotFoundException('Payment order not found');

    const responseBody = { ok: true, bookingId: payment.booking.id, status: 'CONFIRMED' };
    if (payment.status !== 'CAPTURED') {
      await this.repo.capturePaymentAndConfirmBooking({
        paymentId: payment.id,
        bookingId: payment.booking.id,
        providerPaymentId: entity.id,
        rawPayload: body as unknown as Record<string, unknown>,
        idempotencyKey: {
          key: idempKey,
          requestHash: crypto.createHash('sha256').update(rawBody).digest('hex'),
          responseBody,
        },
      });

      this.events.emit('booking.confirmed', {
        bookingId: payment.booking.id,
        referenceCode: payment.booking.referenceCode,
        ownerId: payment.booking.room.property.ownerId,
        baseAmountPaise: payment.booking.baseAmountPaise,
        commissionPaise: payment.booking.commissionPaise,
      } satisfies BookingConfirmedEvent);
    }

    return responseBody;
  }

  @OnEvent('booking.cancelled', { async: true })
  async onBookingCancelled(
    event: BookingCancelledEvent & { refundTo?: 'ORIGINAL' | 'WALLET' },
  ): Promise<void> {
    if (!event.wasConfirmed || event.refundPaise <= 0 || event.refundTo === 'WALLET') return;
    const payment = await this.repo.findCapturedPaymentForBooking(event.bookingId);
    if (!payment?.providerPaymentId) return;

    const { providerRefundId } = await this.provider.refundPayment(
      payment.providerPaymentId,
      event.refundPaise,
    );
    await this.repo.createRefund({
      paymentId: payment.id,
      bookingId: event.bookingId,
      providerRefundId,
      amountPaise: event.refundPaise,
      status: 'PROCESSED',
      reason: 'Guest cancellation refund',
    });
  }
}
