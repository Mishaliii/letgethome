import { Body, Controller, Get, HttpCode, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { Type } from 'class-transformer';
import { IsEmail, IsInt, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { GiftCardsService } from './gift-cards.service.js';

export class PurchaseGiftCardDto {
  @Type(() => Number) @IsInt() @Min(10000) amountPaise!: number;
  @IsEmail() recipientEmail!: string;
}

export class RedeemGiftCardDto {
  @IsString() @MinLength(4) @MaxLength(40) code!: string;
}

@Controller()
export class GiftCardsController {
  constructor(private readonly service: GiftCardsService) {}

  @Post('gift-cards')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  purchase(@CurrentUser() user: AuthenticatedUser, @Body() dto: PurchaseGiftCardDto) {
    return this.service.purchase(user.userId, dto.amountPaise, dto.recipientEmail);
  }

  @Post('gift-cards/:id/mock-activate')
  @HttpCode(200)
  mockActivate(@Param('id') id: string) {
    return this.service.mockActivate(id);
  }

  @Post('gift-cards/redeem')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  redeem(@CurrentUser() user: AuthenticatedUser, @Body() dto: RedeemGiftCardDto, @Req() req: Request) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    return this.service.redeem(user.userId, dto.code, ip);
  }

  @Get('gift-cards/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listMine(user.userId);
  }

  @Patch('admin/gift-cards/:id/void')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  voidCard(@CurrentUser() admin: AuthenticatedUser, @Param('id') id: string) {
    return this.service.voidCard(id, admin.userId);
  }
}
