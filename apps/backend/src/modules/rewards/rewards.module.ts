import { Controller, Get, Injectable, Module, UseGuards } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { UserRole, WalletLedgerEntryType, type RewardsMeResponse } from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { WalletRepository } from '../wallet/wallet.repository.js';

export interface RewardTierConfig {
  name: string;
  minBookings: number;
  cashbackBps: number;
}

export interface BookingCompletedEvent {
  bookingId: string;
  referenceCode: string;
  guestId: string;
  totalAmountPaise: number;
}

const DEFAULT_TIERS: RewardTierConfig[] = [
  { name: 'Silver', minBookings: 0, cashbackBps: 200 },
  { name: 'Gold', minBookings: 3, cashbackBps: 400 },
  { name: 'Platinum', minBookings: 8, cashbackBps: 600 },
];

@Injectable()
export class RewardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly walletRepo: WalletRepository,
  ) {}

  private async getTiers(): Promise<RewardTierConfig[]> {
    const row = await this.prisma.client.adminSetting.findUnique({ where: { key: 'reward_tiers' } });
    const list = Array.isArray(row?.value) ? (row.value as unknown as RewardTierConfig[]) : DEFAULT_TIERS;
    return [...list].sort((a, b) => a.minBookings - b.minBookings);
  }

  async getMyRewards(userId: string): Promise<RewardsMeResponse> {
    const [completedBookings, tiers] = await Promise.all([
      this.prisma.client.booking.count({ where: { guestId: userId, status: 'COMPLETED' } }),
      this.getTiers(),
    ]);
    let current = tiers[0];
    let next: RewardTierConfig | null = null;
    for (let i = 0; i < tiers.length; i++) {
      if (completedBookings >= tiers[i].minBookings) {
        current = tiers[i];
        next = tiers[i + 1] ?? null;
      }
    }
    return {
      completedBookings,
      tierName: current.name,
      cashbackBps: current.cashbackBps,
      nextTierName: next?.name ?? null,
      nextTierMinBookings: next?.minBookings ?? null,
    };
  }

  @OnEvent('booking.completed', { async: true })
  async onBookingCompleted(event: BookingCompletedEvent): Promise<void> {
    const existing = await this.walletRepo.hasLedgerEntry(
      'BOOKING_CASHBACK',
      event.bookingId,
      WalletLedgerEntryType.CASHBACK_CREDIT,
    );
    if (existing > 0) return;

    const rewards = await this.getMyRewards(event.guestId);
    const cashbackPaise = Math.round((event.totalAmountPaise * rewards.cashbackBps) / 10_000);
    if (cashbackPaise <= 0) return;

    await this.walletRepo.credit({
      userId: event.guestId,
      entryType: WalletLedgerEntryType.CASHBACK_CREDIT,
      amountPaise: cashbackPaise,
      referenceType: 'BOOKING_CASHBACK',
      referenceId: event.bookingId,
      description: `${rewards.tierName} tier cashback for ${event.referenceCode}`,
    });
  }
}

@Controller('rewards')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.GUEST)
export class RewardsController {
  constructor(private readonly service: RewardsService) {}

  @Get('me')
  getMyRewards(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyRewards(user.userId);
  }
}

@Module({
  imports: [AuthModule, WalletModule],
  controllers: [RewardsController],
  providers: [RewardsService],
})
export class RewardsModule {}
