import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import crypto from 'node:crypto';
import type { GiftCardResponse, GiftCardStatus } from '@letgethome/types';
import { DbRateLimitService } from '../../common/db-rate-limit.service.js';
import { AuditService } from '../audit/audit.service.js';
import { MAILER_PROVIDER, type MailerProvider } from '../auth/mailer.interface.js';
import { isDemoPaymentsAllowed } from '../payments/payment-mode.util.js';
import { PAYMENT_PROVIDER, type PaymentProvider } from '../payments/payment-provider.interface.js';
import { GiftCardsRepository } from './gift-cards.repository.js';

@Injectable()
export class GiftCardsService {
  constructor(
    private readonly repo: GiftCardsRepository,
    @Inject(PAYMENT_PROVIDER) private readonly paymentProvider: PaymentProvider,
    @Inject(MAILER_PROVIDER) private readonly mailer: MailerProvider,
    private readonly events: EventEmitter2,
    private readonly rateLimit: DbRateLimitService,
    private readonly audit: AuditService,
  ) {}

  async purchase(purchaserId: string, amountPaise: number, recipientEmail: string): Promise<GiftCardResponse> {
    const expiryDays = await this.repo.getGiftCardExpiryDays();
    const expiresAt = new Date(Date.now() + expiryDays * 86_400_000);
    const code = `LGHGC-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { providerOrderId } = await this.paymentProvider.createOrder(amountPaise, code);

    const { card } = await this.repo.createGiftCardWithPayment({
      code,
      amountPaise,
      purchaserId,
      recipientEmail: recipientEmail.trim().toLowerCase(),
      expiresAt,
      provider: this.paymentProvider.providerName,
      providerOrderId,
    });

    return {
      id: card.id,
      code: card.code,
      amountPaise: card.amountPaise,
      recipientEmail: card.recipientEmail,
      status: card.status as GiftCardStatus,
      expiresAt: card.expiresAt.toISOString(),
      providerOrderId,
      ...(isDemoPaymentsAllowed(this.paymentProvider.providerName)
        ? { mockSuccessUrl: `/api/v1/gift-cards/${card.id}/mock-activate` }
        : {}),
    };
  }

  async mockActivate(id: string) {
    if (!isDemoPaymentsAllowed(this.paymentProvider.providerName)) {
      throw new BadRequestException(
        'Mock activation is disabled unless DEMO_PAYMENTS=true in MOCK mode without Razorpay keys',
      );
    }
    const card = await this.repo.findById(id);
    if (!card) throw new NotFoundException('Gift card not found');
    if (card.status === 'ACTIVE' || card.status === 'REDEEMED') {
      return { id: card.id, status: card.status, code: card.code };
    }
    if (card.status !== 'PENDING_PAYMENT') {
      throw new BadRequestException(`Cannot activate gift card in status ${card.status}`);
    }

    const activated = await this.repo.activateGiftCard(
      card.id,
      card.paymentId,
      `mock_gc_pay_${crypto.randomUUID()}`,
    );
    await this.mailer.sendGiftCard(
      activated.recipientEmail,
      activated.code,
      activated.amountPaise,
      activated.expiresAt,
    );
    this.events.emit('gift_card.activated', {
      recipientEmail: activated.recipientEmail,
      code: activated.code,
      amountPaise: activated.amountPaise,
      expiresAt: activated.expiresAt.toISOString(),
    });
    return { id: activated.id, status: activated.status, code: activated.code };
  }

  async redeem(userId: string, code: string, requestIp = 'unknown') {
    await this.rateLimit.consume('giftcard_redeem_user', userId, 10, 900, 'Too many gift card redemption attempts');
    await this.rateLimit.consume('giftcard_redeem_ip', requestIp, 20, 900, 'Too many gift card redemption attempts from this IP');
    return this.repo.redeemAtomic(code.trim().toUpperCase(), userId);
  }

  async listMine(userId: string): Promise<GiftCardResponse[]> {
    const rows = await this.repo.listMine(userId);
    return rows.map((c) => ({
      id: c.id,
      code: c.code,
      amountPaise: c.amountPaise,
      recipientEmail: c.recipientEmail,
      status: c.status as GiftCardStatus,
      expiresAt: c.expiresAt.toISOString(),
    }));
  }

  async voidCard(id: string, adminUserId?: string) {
    const card = await this.repo.findById(id);
    if (!card) throw new NotFoundException('Gift card not found');
    if (card.status === 'REDEEMED') {
      throw new BadRequestException('Cannot void an already redeemed gift card');
    }
    const updated = await this.repo.voidCard(id);
    if (adminUserId) {
      await this.audit.record({
        actorId: adminUserId,
        action: 'ADMIN_GIFT_CARD_VOIDED',
        entityType: 'GiftCard',
        entityId: id,
        metadata: { code: card.code },
      });
    }
    return updated;
  }
}
