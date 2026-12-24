import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { IsString, MinLength } from 'class-validator';
import { UserRole, WalletLedgerEntryType, type ReferralMeResponse } from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { BookingCompletedEvent } from '../rewards/rewards.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { WalletRepository } from '../wallet/wallet.repository.js';

export class ApplyReferralDto {
  @IsString() @MinLength(4) code!: string;
}

@Injectable()
export class ReferralsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly walletRepo: WalletRepository,
  ) {}

  async getMyReferrals(userId: string): Promise<ReferralMeResponse> {
    const [user, rows] = await Promise.all([
      this.prisma.client.user.findUniqueOrThrow({ where: { id: userId } }),
      this.prisma.client.referral.findMany({
        where: { referrerId: userId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return {
      referralCode: user.referralCode,
      referrals: rows.map((r) => ({
        id: r.id,
        status: r.status,
        rewardPaise: r.rewardPaise,
        creditedAt: r.creditedAt ? r.creditedAt.toISOString() : null,
      })),
    };
  }

  async applyReferral(refereeId: string, code: string) {
    const normalized = code.trim().toUpperCase();
    const referrer = await this.prisma.client.user.findUnique({ where: { referralCode: normalized } });
    if (!referrer) throw new NotFoundException('Referral code not found');
    if (referrer.id === refereeId) throw new BadRequestException('Cannot apply your own referral code');

    const existing = await this.prisma.client.referral.findUnique({ where: { refereeId } });
    if (existing) throw new BadRequestException('Referral already applied for this account');

    const rewardSetting = await this.prisma.client.adminSetting.findUnique({
      where: { key: 'referral_reward_paise' },
    });
    const rewardPaise = Number(rewardSetting?.value ?? 20000);

    return this.prisma.client.referral.create({
      data: {
        referrerId: referrer.id,
        refereeId,
        status: 'PENDING',
        rewardPaise,
      },
    });
  }

  @OnEvent('auth.user_signed_up')
  async onUserSignedUp(event: { userId: string; referralCode: string }): Promise<void> {
    try {
      await this.applyReferral(event.userId, event.referralCode);
    } catch {
      // Ignore invalid referral codes during signup activation
    }
  }

  @OnEvent('booking.completed', { async: true })
  async onBookingCompleted(event: BookingCompletedEvent): Promise<void> {
    const referral = await this.prisma.client.referral.findUnique({
      where: { refereeId: event.guestId },
    });
    if (!referral || referral.status === 'CREDITED') return;

    const completedCount = await this.prisma.client.booking.count({
      where: { guestId: event.guestId, status: 'COMPLETED' },
    });
    if (completedCount !== 1) return;

    const claimed = await this.prisma.client.referral.updateMany({
      where: { id: referral.id, status: 'PENDING' },
      data: { status: 'CREDITED', creditedAt: new Date() },
    });
    if (claimed.count === 0) return;

    await Promise.all([
      this.walletRepo.credit({
        userId: referral.referrerId,
        entryType: WalletLedgerEntryType.REFERRAL_CREDIT,
        amountPaise: referral.rewardPaise,
        referenceType: 'REFERRAL',
        referenceId: referral.id,
        description: 'Referral bonus for referred guest first completed stay',
      }),
      this.walletRepo.credit({
        userId: referral.refereeId,
        entryType: WalletLedgerEntryType.REFERRAL_CREDIT,
        amountPaise: referral.rewardPaise,
        referenceType: 'REFERRAL',
        referenceId: referral.id,
        description: 'Welcome referral bonus on first completed stay',
      }),
    ]);
  }
}

@Controller('referrals')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.GUEST)
export class ReferralsController {
  constructor(private readonly service: ReferralsService) {}

  @Get('me')
  getMine(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyReferrals(user.userId);
  }

  @Post('apply')
  @HttpCode(200)
  apply(@CurrentUser() user: AuthenticatedUser, @Body() dto: ApplyReferralDto) {
    return this.service.applyReferral(user.userId, dto.code);
  }
}

@Module({
  imports: [AuthModule, WalletModule],
  controllers: [ReferralsController],
  providers: [ReferralsService],
})
export class ReferralsModule {}
