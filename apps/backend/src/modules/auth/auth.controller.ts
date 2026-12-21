import { Body, Controller, Get, HttpCode, NotFoundException, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { UserRole } from '@letgethome/types';
import { AuthService } from './auth.service.js';
import { Roles } from './decorators/roles.decorator.js';
import { RequestOtpDto, VerifyOtpDto } from './dto/auth.dto.js';
import { ApprovedOwnerGuard } from './guards/approved-owner.guard.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';

const REFRESH_COOKIE_NAME = 'refresh_token';
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api/v1/auth',
    maxAge: REFRESH_MAX_AGE_MS,
  });
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('otp/request')
  @HttpCode(200)
  requestOtp(@Body() dto: RequestOtpDto, @Req() req: Request) {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    return this.authService.requestOtp(dto.email, ip);
  }

  @Post('otp/verify')
  @HttpCode(200)
  async verifyOtp(@Body() dto: VerifyOtpDto, @Res({ passthrough: true }) res: Response) {
    const { auth, refreshToken } = await this.authService.verifyOtp(dto);
    setRefreshCookie(res, refreshToken);
    return auth;
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookieToken = (req.cookies as Record<string, string | undefined> | undefined)?.[REFRESH_COOKIE_NAME];
    const { auth, refreshToken } = await this.authService.refresh(cookieToken);
    setRefreshCookie(res, refreshToken);
    return auth;
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookieToken = (req.cookies as Record<string, string | undefined> | undefined)?.[REFRESH_COOKIE_NAME];
    const result = await this.authService.logout(cookieToken);
    res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
    return result;
  }

  @Get('owner-check')
  @UseGuards(JwtAuthGuard, RolesGuard, ApprovedOwnerGuard)
  @Roles(UserRole.OWNER)
  ownerCheck() {
    if (process.env.NODE_ENV !== 'test') {
      throw new NotFoundException();
    }
    return { ok: true, scope: 'approved-owner' };
  }

  @Get('admin-check')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  adminCheck() {
    if (process.env.NODE_ENV !== 'test') {
      throw new NotFoundException();
    }
    return { ok: true, scope: 'admin' };
  }
}
