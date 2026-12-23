import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { ApprovedOwnerGuard } from '../auth/guards/approved-owner.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  AdminReviewVisibilityDto,
  CreateReviewDto,
  OwnerReplyReviewDto,
  QueryReviewsDto,
  ReviewsService,
} from './reviews.service.js';

@Controller()
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Post('reviews')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReviewDto) {
    return this.service.create(user.userId, dto);
  }

  @Get('properties/:slugOrId/reviews')
  listPublic(@Param('slugOrId') slugOrId: string, @Query() query: QueryReviewsDto) {
    return this.service.listPublicForProperty(slugOrId, query);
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

  @Patch('admin/reviews/:id/visibility')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  adminSetVisibility(@Param('id') id: string, @Body() dto: AdminReviewVisibilityDto) {
    return this.service.adminSetVisibility(id, dto.isHidden);
  }
}
