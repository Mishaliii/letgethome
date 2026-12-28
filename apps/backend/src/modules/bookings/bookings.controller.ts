import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { BookingsService } from './bookings.service.js';
import { CancelBookingBodyDto, CaptureGuestIdDto, QuoteRequestBodyDto } from './dto/booking.dto.js';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly service: BookingsService) {}

  @Post('quote')
  @HttpCode(200)
  getQuote(@Body() dto: QuoteRequestBodyDto, @Req() req: Request) {
    let guestId: string | undefined;
    const auth = req.headers.authorization;
    if (auth?.startsWith('Bearer ') && process.env.JWT_SECRET) {
      try {
        const decoded = jwt.verify(auth.slice(7).trim(), process.env.JWT_SECRET) as { sub?: string };
        guestId = decoded.sub;
      } catch {
        guestId = undefined;
      }
    }
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    return this.service.getQuote(dto, guestId, ip);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  createBooking(
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: QuoteRequestBodyDto,
  ) {
    return this.service.createBooking(user.userId, idempotencyKey, dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listMyBookings(user.userId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.getBooking(user.userId, id);
  }

  @Get(':id/cancel-preview')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  previewCancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.previewCancel(user.userId, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  cancelBooking(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Body() body?: CancelBookingBodyDto,
  ) {
    return this.service.cancelBooking(user.userId, id, idempotencyKey, body?.refundTo ?? 'ORIGINAL');
  }

  @Post(':id/complete')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  completeBooking(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.completeBooking(user.userId, user.role, id);
  }

  @Patch(':id/guest-id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  captureGuestId(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CaptureGuestIdDto,
  ) {
    return this.service.captureGuestId(user.userId, id, dto.guestIdType, dto.guestIdNumber);
  }
}
