import { Controller, Get, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { WalletService } from './wallet.service.js';

@Controller('wallet')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.GUEST)
export class WalletController {
  constructor(private readonly service: WalletService) {}

  @Get()
  getMyWallet(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyWallet(user.userId);
  }

  @Get('ledger')
  getMyLedger(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyLedger(user.userId);
  }
}
