import { Body, Controller, Get, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApprovedOwnerGuard } from '../auth/guards/approved-owner.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { OwnerOverviewService } from './owner-overview.service.js';
import {
  CreateOwnerDocumentDto,
  ListOwnerBookingsQueryDto,
  OwnersService,
  UpdateOwnerProfileDto,
} from './owners.service.js';

@Controller('owner')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OWNER)
export class OwnersController {
  constructor(
    private readonly service: OwnersService,
    private readonly overviewService: OwnerOverviewService,
  ) {}

  @Get('overview')
  getOverview(@CurrentUser() user: AuthenticatedUser) {
    return this.overviewService.getOverview(user.userId);
  }

  @Get('profile')
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getProfile(user.userId);
  }

  @Patch('profile')
  updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateOwnerProfileDto) {
    return this.service.updateProfile(user.userId, dto);
  }

  @Get('documents')
  listDocuments(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listDocuments(user.userId);
  }

  @Post('documents')
  createDocument(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateOwnerDocumentDto) {
    return this.service.createDocument(user.userId, dto);
  }

  @Get('bookings')
  @UseGuards(ApprovedOwnerGuard)
  listBookings(@CurrentUser() user: AuthenticatedUser, @Query() query: ListOwnerBookingsQueryDto) {
    return this.service.listBookings(user.userId, query);
  }

  @Get('ledger')
  @UseGuards(ApprovedOwnerGuard)
  getLedger(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getLedger(user.userId);
  }

  @Get('reviews')
  @UseGuards(ApprovedOwnerGuard)
  listReviews(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listReviews(user.userId);
  }
}
