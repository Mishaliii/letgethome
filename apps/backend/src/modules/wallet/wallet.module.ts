import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { WalletController } from './wallet.controller.js';
import { WalletRepository } from './wallet.repository.js';
import { WalletService } from './wallet.service.js';

@Module({
  imports: [AuthModule],
  controllers: [WalletController],
  providers: [WalletRepository, WalletService],
  exports: [WalletRepository],
})
export class WalletModule {}
