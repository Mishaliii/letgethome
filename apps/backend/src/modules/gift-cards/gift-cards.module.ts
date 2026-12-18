import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { GiftCardsController } from './gift-cards.controller.js';
import { GiftCardsRepository } from './gift-cards.repository.js';
import { GiftCardsService } from './gift-cards.service.js';

@Module({
  imports: [AuthModule, PaymentsModule],
  controllers: [GiftCardsController],
  providers: [GiftCardsRepository, GiftCardsService],
})
export class GiftCardsModule {}
