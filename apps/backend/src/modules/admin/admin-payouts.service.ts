import { Injectable } from '@nestjs/common';
import type { AdminPayoutPreviewItem } from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

interface CandidateGroup {
  ownerId: string;
  businessName: string;
  ownerEmail: string;
  bookingIds: Set<string>;
  ledgerEntryIds: string[];
  netPaise: bigint;
}

@Injectable()
export class AdminPayoutsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getCompletedPayoutPreview(): Promise<AdminPayoutPreviewItem[]> {
    const groups = await this.collectEligibleGroups();
    return groups.map((g) => ({
      ownerId: g.ownerId,
      businessName: g.businessName,
      ownerEmail: g.ownerEmail,
      completedBookingsCount: g.bookingIds.size,
      netPayablePaise: Number(g.netPaise),
    }));
  }

  async runCompletedPayoutBatch(adminUserId: string) {
    const groups = await this.collectEligibleGroups();
    if (groups.length === 0) return [];

    const created = await this.prisma.client.$transaction(async (tx) => {
      const payouts = [];
      for (const group of groups) {
        if (group.netPaise <= 0n || group.ledgerEntryIds.length === 0) continue;
        const payout = await tx.payout.create({
          data: {
            ownerId: group.ownerId,
            totalPaise: group.netPaise,
            status: 'PENDING',
            createdBy: adminUserId,
          },
          include: {
            owner: { select: { businessName: true, user: { select: { email: true } } } },
          },
        });
        await tx.payoutItem.createMany({
          data: group.ledgerEntryIds.map((ledgerEntryId) => ({
            payoutId: payout.id,
            ledgerEntryId,
          })),
        });
        await tx.ledgerEntry.create({
          data: {
            ownerId: group.ownerId,
            payoutId: payout.id,
            entryType: 'PAYOUT_DEBIT',
            amountPaise: -group.netPaise,
            description: `Completed-stays payout batch ${payout.id.slice(0, 8)} initiated`,
          },
        });
        payouts.push(payout);
      }
      return payouts;
    });

    if (created.length > 0) {
      await this.audit.record({
        actorId: adminUserId,
        action: 'ADMIN_PAYOUT_BATCH_RUN',
        entityType: 'Payout',
        entityId: created[0].id,
        metadata: {
          count: created.length,
          totalPaise: created.reduce((acc, p) => acc + Number(p.totalPaise), 0),
        },
      });
    }

    return created.map((p) => ({ ...p, totalPaise: Number(p.totalPaise) }));
  }

  private async collectEligibleGroups(): Promise<CandidateGroup[]> {
    const [entries, overallSums] = await Promise.all([
      this.prisma.client.ledgerEntry.findMany({
        where: {
          bookingId: { not: null },
          entryType: { not: 'PAYOUT_DEBIT' },
          payoutItems: { none: {} },
          booking: { status: 'COMPLETED' },
        },
        include: {
          owner: { select: { id: true, businessName: true, user: { select: { email: true } } } },
        },
      }),
      this.prisma.client.ledgerEntry.groupBy({
        by: ['ownerId'],
        _sum: { amountPaise: true },
      }),
    ]);

    const overallMap = new Map(overallSums.map((s) => [s.ownerId, s._sum.amountPaise ?? 0n]));
    const byOwner = new Map<string, CandidateGroup>();

    for (const row of entries) {
      let group = byOwner.get(row.ownerId);
      if (!group) {
        group = {
          ownerId: row.ownerId,
          businessName: row.owner.businessName,
          ownerEmail: row.owner.user.email,
          bookingIds: new Set<string>(),
          ledgerEntryIds: [],
          netPaise: 0n,
        };
        byOwner.set(row.ownerId, group);
      }
      if (row.bookingId) group.bookingIds.add(row.bookingId);
      group.ledgerEntryIds.push(row.id);
      group.netPaise += row.amountPaise;
    }

    const result: CandidateGroup[] = [];
    for (const group of byOwner.values()) {
      const overall = overallMap.get(group.ownerId) ?? 0n;
      const capped = group.netPaise < overall ? group.netPaise : overall;
      if (capped > 0n) {
        group.netPaise = capped;
        result.push(group);
      }
    }
    return result;
  }
}
