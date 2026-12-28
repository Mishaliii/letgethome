import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import type { HealthResponse } from '@letgethome/types';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { TimingInterceptor } from './common/timing.interceptor.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { AvailabilityModule } from './modules/availability/availability.module.js';
import { BookingsModule } from './modules/bookings/bookings.module.js';
import { CallbacksModule } from './modules/callbacks/callbacks.module.js';
import { ChatbotModule } from './modules/chatbot/chatbot.module.js';
import { CollectionsModule } from './modules/collections/collections.module.js';
import { CouponsModule } from './modules/coupons/coupons.module.js';
import { FilesModule } from './modules/files/files.module.js';
import { GiftCardsModule } from './modules/gift-cards/gift-cards.module.js';
import { JobsModule } from './modules/jobs/jobs.module.js';
import { LedgerModule } from './modules/ledger/ledger.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { OwnersModule } from './modules/owners/owners.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { PropertiesModule } from './modules/properties/properties.module.js';
import { ReferralsModule } from './modules/referrals/referrals.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { RewardsModule } from './modules/rewards/rewards.module.js';
import { SearchModule } from './modules/search/search.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { WalletModule } from './modules/wallet/wallet.module.js';
import { WishlistModule } from './modules/wishlist/wishlist.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { PrismaService } from './prisma/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  getHealth(): HealthResponse {
    return { status: 'ok', service: 'letgethome-backend', database: 'skipped' };
  }

  @Get('db')
  async getDatabaseHealth(): Promise<HealthResponse> {
    try {
      await this.prisma.ping();
      return { status: 'ok', service: 'letgethome-backend', database: 'up' };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        service: 'letgethome-backend',
        database: 'down',
      });
    }
  }
}

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    PrismaModule,
    AuditModule,
    AuthModule,
    UsersModule,
    FilesModule,
    PropertiesModule,
    AdminModule,
    AvailabilityModule,
    SearchModule,
    CouponsModule,
    CallbacksModule,
    JobsModule,
    LedgerModule,
    PaymentsModule,
    BookingsModule,
    WalletModule,
    RewardsModule,
    GiftCardsModule,
    ReferralsModule,
    NotificationsModule,
    OwnersModule,
    ChatbotModule,
    ReviewsModule,
    WishlistModule,
    CollectionsModule,
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: TimingInterceptor,
    },
  ],
})
export class AppModule {}
