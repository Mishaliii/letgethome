import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { LedgerEntryType } from '@letgethome/types';
import { LedgerRepository } from './ledger.repository.js';

export interface BookingConfirmedEvent {
  bookingId: string;
  referenceCode: string;
  ownerId: string;
  baseAmountPaise: number;
  commissionPaise: number;
}

export interface BookingCancelledEvent {
  bookingId: string;
  referenceCode: string;
  ownerId: string;
  wasConfirmed: boolean;
  baseAmountPaise: number;
  commissionPaise: number;
  refundPaise: number;
  totalAmountPaise: number;
}

@Injectable()
export class LedgerService {
  constructor(private readonly repo: LedgerRepository) {}

  @OnEvent('booking.confirmed', { async: true })
  async onBookingConfirmed(event: BookingConfirmedEvent): Promise<void> {
    const exists = await this.repo.hasEntryForBooking(event.bookingId, LedgerEntryType.BOOKING_CREDIT);
    if (exists > 0) return;

    await this.repo.createEntries([
      {
        ownerId: event.ownerId,
        bookingId: event.bookingId,
        entryType: LedgerEntryType.BOOKING_CREDIT,
        amountPaise: BigInt(event.baseAmountPaise),
        description: `Booking ${event.referenceCode} gross room revenue`,
      },
      {
        ownerId: event.ownerId,
        bookingId: event.bookingId,
        entryType: LedgerEntryType.COMMISSION_DEBIT,
        amountPaise: BigInt(-event.commissionPaise),
        description: `Platform commission for ${event.referenceCode}`,
      },
    ]);
  }

  @OnEvent('booking.cancelled', { async: true })
  async onBookingCancelled(event: BookingCancelledEvent): Promise<void> {
    if (!event.wasConfirmed || event.refundPaise <= 0) return;
    const exists = await this.repo.hasEntryForBooking(
      event.bookingId,
      LedgerEntryType.CANCELLATION_REVERSAL,
    );
    if (exists > 0) return;

    const netOwnerPaise = event.baseAmountPaise - event.commissionPaise;
    const reversalPaise = Math.round((netOwnerPaise * event.refundPaise) / event.totalAmountPaise);
    if (reversalPaise <= 0) return;

    await this.repo.createEntries([
      {
        ownerId: event.ownerId,
        bookingId: event.bookingId,
        entryType: LedgerEntryType.CANCELLATION_REVERSAL,
        amountPaise: BigInt(-reversalPaise),
        description: `Cancellation reversal for ${event.referenceCode}`,
      },
    ]);
  }
}
