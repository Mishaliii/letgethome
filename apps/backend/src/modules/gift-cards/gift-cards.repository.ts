import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class GiftCardsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getGiftCardExpiryDays(): Promise<number> {
    const row = await this.prisma.client.adminSetting.findUnique({ where: { key: 'gift_card_expiry_days' } });
    return Number(row?.value ?? 365);
  }

  async createGiftCardWithPayment(params: {
    code: string;
    amountPaise: number;
    purchaserId: string;
    recipientEmail: string;
    expiresAt: Date;
    provider: string;
    providerOrderId: string;
  }) {
    return this.prisma.client.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          provider: params.provider,
          providerOrderId: params.providerOrderId,
          amountPaise: params.amountPaise,
          status: 'CREATED',
        },
      });
      const card = await tx.giftCard.create({
        data: {
          code: params.code,
          amountPaise: params.amountPaise,
          purchaserId: params.purchaserId,
          recipientEmail: params.recipientEmail,
          paymentId: payment.id,
          status: 'PENDING_PAYMENT',
          expiresAt: params.expiresAt,
        },
      });
      return { card, payment };
    });
  }

  findById(id: string) {
    return this.prisma.client.giftCard.findUnique({ where: { id }, include: { payment: true } });
  }

  async activateGiftCard(id: string, paymentId: string | null, providerPaymentId: string) {
    return this.prisma.client.$transaction(async (tx) => {
      if (paymentId) {
        await tx.payment.update({
          where: { id: paymentId },
          data: { status: 'CAPTURED', providerPaymentId },
        });
      }
      return tx.giftCard.update({
        where: { id },
        data: { status: 'ACTIVE' },
      });
    });
  }

  async redeemAtomic(code: string, userId: string) {
    return this.prisma.client.$transaction(async (tx) => {
      const card = await tx.giftCard.findUnique({ where: { code } });
      if (!card) throw new NotFoundException('Gift card not found');
      if (card.status !== 'ACTIVE') {
        throw new BadRequestException(`Gift card cannot be redeemed (status: ${card.status})`);
      }
      if (card.expiresAt <= new Date()) {
        await tx.giftCard.update({ where: { id: card.id }, data: { status: 'EXPIRED' } });
        throw new BadRequestException('Gift card has expired');
      }

      const claimed = await tx.giftCard.updateMany({
        where: { id: card.id, status: 'ACTIVE', expiresAt: { gt: new Date() } },
        data: { status: 'REDEEMED', redeemedBy: userId, redeemedAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new BadRequestException('Gift card already redeemed');
      }

      const wallet = await tx.wallet.upsert({
        where: { userId },
        update: { balancePaise: { increment: BigInt(card.amountPaise) } },
        create: { userId, balancePaise: BigInt(card.amountPaise) },
      });
      await tx.walletLedger.create({
        data: {
          walletId: wallet.id,
          entryType: 'GIFT_CARD_REDEEM',
          amountPaise: BigInt(card.amountPaise),
          referenceType: 'GIFT_CARD',
          referenceId: card.id,
          description: `Redeemed gift card ${card.code}`,
        },
      });

      return { cardId: card.id, amountPaise: card.amountPaise, balancePaise: Number(wallet.balancePaise) };
    });
  }

  listMine(userId: string) {
    return this.prisma.client.giftCard.findMany({
      where: { OR: [{ purchaserId: userId }, { redeemedBy: userId }] },
      orderBy: { createdAt: 'desc' },
    });
  }

  voidCard(id: string) {
    return this.prisma.client.giftCard.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}
