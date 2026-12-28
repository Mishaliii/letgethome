import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { UserRole } from '@letgethome/types';
import { PublicCache } from '../../common/public-cache.interceptor.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApprovedOwnerGuard } from '../auth/guards/approved-owner.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { GoogleReviewsService } from './google-reviews.service.js';
import {
  AdminReviewVisibilityDto,
  CreateReviewDto,
  OwnerReplyReviewDto,
  QueryReviewsDto,
  ReviewsService,
} from './reviews.service.js';

@Controller()
export class ReviewsController {
  constructor(
    private readonly service: ReviewsService,
    private readonly googleReviews: GoogleReviewsService,
  ) {}

  @Post('reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateReviewDto,
    @Req() req: Request,
  ) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    return this.service.create(user.userId, dto, ip);
  }

  @Get('properties/:slugOrId/reviews')
  @PublicCache()
  listPublic(@Param('slugOrId') slugOrId: string, @Query() query: QueryReviewsDto) {
    return this.service.listPublicForProperty(slugOrId, query);
  }

  @Get('properties/:slugOrId/google-reviews')
  @PublicCache()
  getGoogleReviews(@Param('slugOrId') slugOrId: string) {
    return this.googleReviews.getForProperty(slugOrId);
  }

  @Patch('owner/reviews/:id/reply')
  @UseGuards(JwtAuthGuard, RolesGuard, ApprovedOwnerGuard)
  @Roles(UserRole.OWNER)
  ownerReply(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: OwnerReplyReviewDto,
  ) {
    return this.service.ownerReply(user.userId, id, dto);
  }

  @Get('admin/reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  listForAdmin() {
    return this.service.listForAdmin();
  }

  @Patch('admin/reviews/:id/visibility')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  adminSetVisibility(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminReviewVisibilityDto,
  ) {
    return this.service.adminSetVisibility(admin.userId, id, dto.isHidden, dto.reason);
  }
}
