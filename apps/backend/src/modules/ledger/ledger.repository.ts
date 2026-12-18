import { Injectable } from '@nestjs/common';
import type { LedgerEntryType } from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class LedgerRepository {
  constructor(private readonly prisma: PrismaService) {}

  hasEntryForBooking(bookingId: string, entryType: LedgerEntryType): Promise<number> {
    return this.prisma.client.ledgerEntry.count({
      where: { bookingId, entryType },
    });
  }

  createEntries(
    entries: Array<{
      ownerId: string;
      bookingId: string;
      entryType: LedgerEntryType;
      amountPaise: bigint;
      description: string;
    }>,
  ) {
    return this.prisma.client.ledgerEntry.createMany({ data: entries });
  }
}
