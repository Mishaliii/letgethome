import { Body, Controller, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import { PublicCache } from '../../common/public-cache.interceptor.js';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import {
  CollectionsService,
  CreateCollectionDto,
  SetCollectionItemsDto,
  UpdateCollectionDto,
} from './collections.service.js';

@Controller()
export class CollectionsController {
  constructor(private readonly service: CollectionsService) {}

  @Get('collections/:slug')
  @PublicCache()
  getPublicBySlug(@Param('slug') slug: string) {
    return this.service.getPublicBySlug(slug);
  }

  @Get('properties/:slugOrId/similar')
  @PublicCache()
  getSimilar(@Param('slugOrId') slugOrId: string) {
    return this.service.getSimilarStays(slugOrId);
  }

  @Get('admin/collections')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  listAdmin() {
    return this.service.listAdmin();
  }

  @Post('admin/collections')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  createAdmin(@CurrentUser() admin: AuthenticatedUser, @Body() dto: CreateCollectionDto) {
    return this.service.createAdmin(admin.userId, dto);
  }

  @Patch('admin/collections/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  updateAdmin(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateCollectionDto,
  ) {
    return this.service.updateAdmin(admin.userId, id, dto);
  }

  @Put('admin/collections/:id/items')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  setItems(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SetCollectionItemsDto,
  ) {
    return this.service.setItemsAdmin(admin.userId, id, dto.propertyIds);
  }
}
