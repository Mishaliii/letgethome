import { Controller, Delete, Get, Headers, Param, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@letgethome/types';
import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { WishlistService } from './wishlist.service.js';

function extractOptionalUserId(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ') || !process.env.JWT_SECRET) return null;
  try {
    const decoded = jwt.verify(auth.slice(7).trim(), process.env.JWT_SECRET) as { sub?: string };
    return decoded.sub ?? null;
  } catch {
    return null;
  }
}

@Controller()
export class WishlistController {
  constructor(private readonly service: WishlistService) {}

  @Get('wishlist')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  listWishlist(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listWishlist(user.userId);
  }

  @Post('wishlist/:propertyId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  addToWishlist(@CurrentUser() user: AuthenticatedUser, @Param('propertyId') propertyId: string) {
    return this.service.addToWishlist(user.userId, propertyId);
  }

  @Delete('wishlist/:propertyId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.GUEST)
  removeFromWishlist(@CurrentUser() user: AuthenticatedUser, @Param('propertyId') propertyId: string) {
    return this.service.removeFromWishlist(user.userId, propertyId);
  }

  @Post('recently-viewed/:propertyId')
  recordRecentlyViewed(
    @Param('propertyId') propertyId: string,
    @Req() req: Request,
    @Headers('x-guest-token') guestToken?: string,
  ) {
    return this.service.recordRecentlyViewed(propertyId, extractOptionalUserId(req), guestToken);
  }

  @Get('recently-viewed')
  listRecentlyViewed(@Req() req: Request, @Headers('x-guest-token') guestToken?: string) {
    return this.service.listRecentlyViewed(extractOptionalUserId(req), guestToken);
  }
}
