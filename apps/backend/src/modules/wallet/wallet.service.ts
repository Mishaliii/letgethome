import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { WalletLedgerEntryType, type WalletResponse } from '@letgethome/types';
import type { BookingCancelledEvent } from '../ledger/ledger.service.js';
import { WalletRepository } from './wallet.repository.js';

@Injectable()
export class WalletService {
  constructor(private readonly repo: WalletRepository) {}

  async getMyWallet(userId: string): Promise<WalletResponse> {
    const wallet = await this.repo.getOrCreateWallet(userId);
    return {
      id: wallet.id,
      userId: wallet.userId,
      balancePaise: Number(wallet.balancePaise),
    };
  }

  async getMyLedger(userId: string) {
    const wallet = await this.repo.getOrCreateWallet(userId);
    const rows = await this.repo.listLedger(wallet.id);
    return rows.map((r) => ({
      id: r.id,
      entryType: r.entryType,
      amountPaise: Number(r.amountPaise),
      referenceType: r.referenceType,
      referenceId: r.referenceId,
      description: r.description,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  @OnEvent('booking.cancelled', { async: true })
  async onBookingCancelled(
    event: BookingCancelledEvent & { guestId?: string; refundTo?: 'ORIGINAL' | 'WALLET'; walletUsedPaise?: number },
  ): Promise<void> {
    if (!event.guestId) return;

    // Restore walletUsedPaise on free cancellation if paid partially by wallet
    if (event.walletUsedPaise && event.walletUsedPaise > 0) {
      const restored = await this.repo.hasLedgerEntry('BOOKING', event.bookingId, WalletLedgerEntryType.REVERSAL);
      if (restored === 0) {
        await this.repo.credit({
          userId: event.guestId,
          entryType: WalletLedgerEntryType.REVERSAL,
          amountPaise: event.walletUsedPaise,
          referenceType: 'BOOKING',
          referenceId: event.bookingId,
          description: `Wallet credit restored on cancellation of ${event.referenceCode}`,
        });
      }
    }

    // Refund paid amount to wallet when refundTo === 'WALLET'
    if (event.wasConfirmed && event.refundTo === 'WALLET' && event.refundPaise > 0) {
      const exists = await this.repo.hasLedgerEntry('BOOKING', event.bookingId, WalletLedgerEntryType.REFUND_CREDIT);
      if (exists === 0) {
        await this.repo.credit({
          userId: event.guestId,
          entryType: WalletLedgerEntryType.REFUND_CREDIT,
          amountPaise: event.refundPaise,
          referenceType: 'BOOKING',
          referenceId: event.bookingId,
          description: `Cancellation refund to wallet for ${event.referenceCode}`,
        });
      }
    }
  }
}
