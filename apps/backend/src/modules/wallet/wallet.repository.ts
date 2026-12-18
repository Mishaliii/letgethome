import { Injectable } from '@nestjs/common';
import type { WalletLedgerEntryType } from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class WalletRepository {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateWallet(userId: string) {
    return this.prisma.client.wallet.upsert({
      where: { userId },
      update: {},
      create: { userId, balancePaise: 0n },
    });
  }

  async listLedger(walletId: string) {
    return this.prisma.client.walletLedger.findMany({
      where: { walletId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  hasLedgerEntry(referenceType: string, referenceId: string, entryType: WalletLedgerEntryType) {
    return this.prisma.client.walletLedger.count({
      where: { referenceType, referenceId, entryType },
    });
  }

  async credit(params: {
    userId: string;
    entryType: WalletLedgerEntryType;
    amountPaise: number;
    referenceType: string;
    referenceId: string;
    description: string;
  }) {
    if (params.amountPaise <= 0) return null;
    return this.prisma.client.$transaction(async (tx) => {
      const wallet = await tx.wallet.upsert({
        where: { userId: params.userId },
        update: { balancePaise: { increment: BigInt(params.amountPaise) } },
        create: { userId: params.userId, balancePaise: BigInt(params.amountPaise) },
      });
      await tx.walletLedger.create({
        data: {
          walletId: wallet.id,
          entryType: params.entryType,
          amountPaise: BigInt(params.amountPaise),
          referenceType: params.referenceType,
          referenceId: params.referenceId,
          description: params.description,
        },
      });
      return wallet;
    });
  }
}
