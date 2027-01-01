import os from 'node:os';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  NotFoundException,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { UserRole } from '@letgethome/types';
import { AdminAuthService } from './admin-auth.service.js';
import { AuthPasswordService } from './auth-password.service.js';
import { AuthService } from './auth.service.js';
import { CurrentUser, type AuthenticatedUser } from './decorators/current-user.decorator.js';
import { Roles } from './decorators/roles.decorator.js';
import {
  AdminLoginResendDto,
  AdminLoginStartDto,
  AdminLoginVerifyDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginPasswordDto,
  RequestOtpDto,
  ResetPasswordDto,
  SetPasswordDto,
  SignupDto,
  VerifyOtpDto,
} from './dto/auth.dto.js';
import { ApprovedOwnerGuard } from './guards/approved-owner.guard.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';

const REFRESH_COOKIE_NAME = 'refresh_token';
const SESSION_HINT_COOKIE_NAME = 'lgh_session';
const REFRESH_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  const configured = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  for (const origin of configured) {
    allowed.add(origin);
  }
  if (process.env.NODE_ENV !== 'production') {
    allowed.add('http://localhost:3000');
    allowed.add('http://127.0.0.1:3000');
    for (const ifaces of Object.values(os.networkInterfaces())) {
      for (const iface of ifaces ?? []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          allowed.add(`http://${iface.address}:3000`);
        }
      }
    }
  }
  return allowed;
}

function assertCsrfOrigin(req: Request): void {
  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;
  const allowed = getAllowedOrigins();

  if (originHeader) {
    if (!allowed.has(originHeader.replace(/\/$/, ''))) {
      throw new ForbiddenException('Cross-origin cookie request rejected');
    }
    return;
  }

  if (refererHeader) {
    try {
      const refOrigin = new URL(refererHeader).origin;
      if (!allowed.has(refOrigin)) {
        throw new ForbiddenException('Cross-origin cookie request rejected');
      }
    } catch {
      throw new ForbiddenException('Invalid request referer');
    }
  }
}

export function setRefreshCookie(res: Response, token: string): void {
  const secure = process.env.NODE_ENV === 'production';
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/api/v1/auth',
    maxAge: REFRESH_MAX_AGE_MS,
  });
  // Hint cookie contains zero user data and is never trusted for authorization
  res.cookie(SESSION_HINT_COOKIE_NAME, '1', {
    httpOnly: false,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: REFRESH_MAX_AGE_MS,
  });
}

function clearRefreshCookies(res: Response): void {
  const secure = process.env.NODE_ENV === 'production';
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/api/v1/auth',
  });
  res.clearCookie(SESSION_HINT_COOKIE_NAME, {
    httpOnly: false,
    sameSite: 'lax',
    secure,
    path: '/',
  });
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly authPasswordService: AuthPasswordService,
    private readonly adminAuthService: AdminAuthService,
  ) {}

  @Post('signup')
  @HttpCode(200)
  signup(@Body() dto: SignupDto, @Req() req: Request) {
    return this.authPasswordService.signup(dto, getClientIp(req));
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginPasswordDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { auth, refreshToken } = await this.authPasswordService.loginWithPassword(dto, getClientIp(req));
    setRefreshCookie(res, refreshToken);
    return auth;
  }

  @Post('admin/login/start')
  @HttpCode(200)
  async adminLoginStart(
    @Body() dto: AdminLoginStartDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.adminAuthService.startLogin(dto, getClientIp(req));
    if (result.refreshToken) {
      setRefreshCookie(res, result.refreshToken);
    }
    const { refreshToken: _rt, ...publicResult } = result;
    return publicResult;
  }

  @Post('admin/login/resend')
  @HttpCode(200)
  adminLoginResend(@Body() dto: AdminLoginResendDto, @Req() req: Request) {
    return this.adminAuthService.resendOtp(dto.challengeToken, getClientIp(req), dto.clientRequestId);
  }

  @Post('admin/login/verify')
  @HttpCode(200)
  async adminLoginVerify(
    @Body() dto: AdminLoginVerifyDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { auth, refreshToken } = await this.adminAuthService.verifyLogin(dto, getClientIp(req));
    setRefreshCookie(res, refreshToken);
    return auth;
  }

  @Get('otp/status')
  getOtpStatus(@Query('email') email?: string) {
    if (!email || !email.includes('@')) {
      throw new BadRequestException('Valid email query parameter is required');
    }
    return this.authService.getOtpStatus(email);
  }

  @Post('otp/request')
  @HttpCode(200)
  requestOtp(@Body() dto: RequestOtpDto, @Req() req: Request) {
    return this.authService.requestOtp(dto.email, getClientIp(req), dto.clientRequestId);
  }

  @Post('otp/verify')
  @HttpCode(200)
  async verifyOtp(@Body() dto: VerifyOtpDto, @Res({ passthrough: true }) res: Response) {
    const { auth, refreshToken } = await this.authService.verifyOtp(dto);
    setRefreshCookie(res, refreshToken);
    return auth;
  }

  @Post('password/forgot')
  @HttpCode(200)
  forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.authPasswordService.forgotPassword(dto, getClientIp(req));
  }

  @Post('password/reset')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authPasswordService.resetPassword(dto);
  }

  @Post('password/set')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  async setPassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { auth, refreshToken } = await this.authPasswordService.setPassword(user.userId, dto);
    setRefreshCookie(res, refreshToken);
    return auth;
  }

  @Post('password/change')
  @HttpCode(200)
  @UseGuards(JwtAuthGuard)
  async changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authPasswordService.changePassword(user.userId, dto);
    clearRefreshCookies(res);
    return result;
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    assertCsrfOrigin(req);
    const cookieToken = (req.cookies as Record<string, string | undefined> | undefined)?.[REFRESH_COOKIE_NAME];
    try {
      const { auth, refreshToken } = await this.authService.refresh(cookieToken);
      setRefreshCookie(res, refreshToken);
      return auth;
    } catch (err) {
      clearRefreshCookies(res);
      throw err;
    }
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    assertCsrfOrigin(req);
    const cookieToken = (req.cookies as Record<string, string | undefined> | undefined)?.[REFRESH_COOKIE_NAME];
    const result = await this.authService.logout(cookieToken);
    clearRefreshCookies(res);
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
