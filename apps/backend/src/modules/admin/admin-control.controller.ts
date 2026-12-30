import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AdminControlService } from './admin-control.service.js';
import { AdminPayoutsService } from './admin-payouts.service.js';
import {
  AdminCancelBookingDto,
  AdminFeaturedOrderDto,
  AdminNoShowDto,
  AdminPaymentsLedgerQueryDto,
  AdminRevokeSessionsDto,
  AdminUserRoleDto,
} from './dto/admin-control.dto.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminControlController {
  constructor(
    private readonly control: AdminControlService,
    private readonly payouts: AdminPayoutsService,
  ) {}

  @Get('users/:id')
  getUserDetail(@Param('id') id: string) {
    return this.control.getUserDetail(id);
  }

  @Post('users/:id/revoke-sessions')
  revokeUserSessions(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminRevokeSessionsDto,
  ) {
    return this.control.revokeUserSessions(admin.userId, id, dto.reason);
  }

  @Patch('users/:id/role')
  setUserRole(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminUserRoleDto,
  ) {
    return this.control.setUserRole(admin.userId, id, dto.role, dto.reason);
  }

  @Patch('bookings/:id/cancel')
  cancelBooking(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminCancelBookingDto,
  ) {
    return this.control.cancelBooking(admin.userId, id, dto.reason);
  }

  @Patch('bookings/:id/no-show')
  markBookingNoShow(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminNoShowDto,
  ) {
    return this.control.markBookingNoShow(admin.userId, id, dto.reason);
  }

  @Get('payments-ledger')
  listPaymentsLedger(@Query() query: AdminPaymentsLedgerQueryDto) {
    return this.control.listPaymentsLedger(query);
  }

  @Get('payouts/preview')
  previewPayouts() {
    return this.payouts.getCompletedPayoutPreview();
  }

  @Get('featured')
  listFeatured() {
    return this.control.listFeaturedProperties();
  }

  @Patch('featured')
  updateFeatured(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminFeaturedOrderDto) {
    return this.control.updateFeaturedOrder(admin.userId, dto);
  }

  @Get('system-status')
  getSystemStatus() {
    return this.control.getSystemStatus();
  }
}
