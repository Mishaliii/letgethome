import { Body, Controller, Delete, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { AdminCatalogService } from './admin-catalog.service.js';
import {
  AdminAmenityDto,
  AdminAreaDto,
  AdminBannerDto,
  AdminCityDto,
  AdminCouponDto,
  AdminSettingsUpdateDto,
  AdminUpdateCouponDto,
} from './dto/admin-ops.dto.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminCatalogController {
  constructor(private readonly ops: AdminCatalogService) {}

  @Get('coupons')
  listCoupons() {
    return this.ops.listCoupons();
  }

  @Post('coupons')
  createCoupon(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminCouponDto) {
    return this.ops.createCoupon(admin.userId, dto);
  }

  @Patch('coupons/:id')
  updateCoupon(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AdminUpdateCouponDto,
  ) {
    return this.ops.updateCoupon(admin.userId, id, dto);
  }

  @Get('gift-cards')
  listGiftCards() {
    return this.ops.listGiftCards();
  }

  @Get('banners')
  listBanners() {
    return this.ops.listBanners();
  }

  @Post('banners')
  createBanner(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminBannerDto) {
    return this.ops.createBanner(admin.userId, dto);
  }

  @Delete('banners/:id')
  deleteBanner(@CurrentUser() admin: AuthenticatedUser, @Param('id') id: string) {
    return this.ops.deleteBanner(admin.userId, id);
  }

  @Get('settings')
  listSettings() {
    return this.ops.listSettings();
  }

  @Put('settings')
  updateSettings(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminSettingsUpdateDto) {
    return this.ops.updateSettings(admin.userId, dto.settings);
  }

  @Get('cities')
  listCities() {
    return this.ops.listCitiesWithAreas();
  }

  @Post('cities')
  createCity(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminCityDto) {
    return this.ops.createCity(admin.userId, dto);
  }

  @Post('areas')
  createArea(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminAreaDto) {
    return this.ops.createArea(admin.userId, dto);
  }

  @Get('amenities')
  listAmenities() {
    return this.ops.listAmenities();
  }

  @Post('amenities')
  createAmenity(@CurrentUser() admin: AuthenticatedUser, @Body() dto: AdminAmenityDto) {
    return this.ops.createAmenity(admin.userId, dto);
  }
}
