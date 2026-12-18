import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PaymentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findBookingForOrder(bookingId: string) {
    return this.prisma.client.booking.findUnique({ where: { id: bookingId } });
  }

  createPayment(data: {
    bookingId: string;
    provider: string;
    providerOrderId: string;
    amountPaise: number;
  }) {
    return this.prisma.client.payment.create({ data });
  }

  findPaymentByOrderId(providerOrderId: string) {
    return this.prisma.client.payment.findUnique({
      where: { providerOrderId },
      include: { booking: { include: { room: { include: { property: true } } } } },
    });
  }

  findIdempotencyKey(key: string) {
    return this.prisma.client.idempotencyKey.findUnique({ where: { key } });
  }

  async capturePaymentAndConfirmBooking(params: {
    paymentId: string;
    bookingId: string;
    providerPaymentId: string;
    rawPayload: Record<string, unknown>;
    idempotencyKey?: { key: string; requestHash: string; responseBody: Record<string, unknown> };
  }) {
    return this.prisma.client.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: params.paymentId },
        data: {
          status: 'CAPTURED',
          providerPaymentId: params.providerPaymentId,
          rawPayload: params.rawPayload as Prisma.InputJsonValue,
        },
      });
      await tx.booking.update({
        where: { id: params.bookingId },
        data: { status: 'CONFIRMED', holdExpiresAt: null },
      });
      if (params.idempotencyKey) {
        await tx.idempotencyKey.create({
          data: {
            key: params.idempotencyKey.key,
            scope: 'PAYMENT_WEBHOOK',
            requestHash: params.idempotencyKey.requestHash,
            responseStatus: 200,
            responseBody: params.idempotencyKey.responseBody as Prisma.InputJsonValue,
          },
        });
      }
    });
  }

  findCapturedPaymentForBooking(bookingId: string) {
    return this.prisma.client.payment.findFirst({
      where: { bookingId, status: 'CAPTURED' },
      orderBy: { createdAt: 'desc' },
    });
  }

  createRefund(data: {
    paymentId: string;
    bookingId: string;
    providerRefundId: string;
    amountPaise: number;
    status: 'PROCESSED';
    reason: string;
  }) {
    return this.prisma.client.refund.create({ data });
  }
}
