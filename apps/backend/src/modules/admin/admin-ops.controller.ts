import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { BookingStatus, UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AdminOpsService } from './admin-ops.service.js';
import {
  AdminManualBookingDto,
  AdminMarkPayoutPaidDto,
  AdminRefundDto,
  AdminUserStatusDto,
} from './dto/admin-ops.dto.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminOpsController {
  constructor(private readonly ops: AdminOpsService) {}

  @Get('dashboard')
  getDashboard() {
    return this.ops.getDashboard();
  }

  @Get('owners')
  listOwners() {
    return this.ops.listOwners();
  }

  @Get('properties')
  listProperties() {
    return this.ops.listProperties();
  }

  @Get('bookings')
  listBookings(@Query('status') status?: BookingStatus) {
    return this.ops.listBookings(status);
  }

  @Post('bookings/manual')
  createManualBooking(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminManualBookingDto) {
    return this.ops.createManualBooking(admin.userId, dto);
  }

  @Post('bookings/:id/refund')
  refundBooking(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminRefundDto,
  ) {
    return this.ops.refundBooking(admin.userId, id, dto);
  }

  @Get('payouts')
  listPayouts() {
    return this.ops.listPayouts();
  }

  @Post('payouts/run')
  runPayouts(@CurrentUser() admin: AuthenticatedUser) {
    return this.ops.runPayouts(admin.userId);
  }

  @Patch('payouts/:id/paid')
  markPayoutPaid(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminMarkPayoutPaidDto,
  ) {
    return this.ops.markPayoutPaid(admin.userId, id, dto.referenceNo);
  }

  @Get('users')
  listUsers() {
    return this.ops.listUsers();
  }

  @Patch('users/:id/status')
  setUserStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminUserStatusDto,
  ) {
    return this.ops.setUserStatus(admin.userId, id, dto.isActive);
  }

  @Get('audit-logs')
  listAuditLogs() {
    return this.ops.listAuditLogs();
  }

  @Get('chat/sessions')
  listChatSessions() {
    return this.ops.listChatSessions();
  }
}
