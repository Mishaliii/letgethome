import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { AuthResponse, OwnerStatus, UserProfileResponse, UserRole } from '@letgethome/types';
import { AuthRepository } from './auth.repository.js';
import type { VerifyOtpDto } from './dto/auth.dto.js';
import { MAILER_PROVIDER, type MailerProvider } from './mailer.interface.js';

const OTP_EXPIRY_MINUTES = 10;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RATE_WINDOW_MINUTES = 10;
const OTP_MAX_PER_EMAIL = 3;
const OTP_MAX_PER_IP = 10;
const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_DAYS = 7;

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepo: AuthRepository,
    @Inject(MAILER_PROVIDER) private readonly mailer: MailerProvider,
  ) {}

  private getSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    return secret;
  }

  private hashOtp(email: string, code: string): string {
    return crypto.createHmac('sha256', this.getSecret()).update(`${email}:${code}`).digest('hex');
  }

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private signAccessToken(user: { id: string; email: string; role: UserRole }): string {
    return jwt.sign({ sub: user.id, email: user.email, role: user.role }, this.getSecret(), {
      expiresIn: ACCESS_TOKEN_TTL,
    });
  }

  private toUserProfile(user: {
    id: string;
    email: string;
    name: string;
    phone?: string | null;
    referralCode?: string;
    role: string;
    ownerProfile?: { status: string } | null;
  }): UserProfileResponse {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone ?? null,
      ...(user.referralCode ? { referralCode: user.referralCode } : {}),
      role: user.role as UserRole,
      ...(user.ownerProfile ? { ownerStatus: user.ownerProfile.status as OwnerStatus } : {}),
    };
  }

  async requestOtp(
    rawEmail: string,
    requestIp: string,
  ): Promise<{ message: string; expiresInMinutes: number; demoCode?: string }> {
    const email = rawEmail.trim().toLowerCase();
    const windowStart = new Date(Date.now() - OTP_RATE_WINDOW_MINUTES * 60_000);

    const [emailCount, ipCount] = await Promise.all([
      this.authRepo.countRecentOtpsByEmail(email, windowStart),
      this.authRepo.countRecentOtpsByIp(requestIp, windowStart),
    ]);

    if (emailCount >= OTP_MAX_PER_EMAIL) {
      throw new HttpException('Too many OTP requests for this email', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (ipCount >= OTP_MAX_PER_IP) {
      throw new HttpException('Too many OTP requests from this IP', HttpStatus.TOO_MANY_REQUESTS);
    }

    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = this.hashOtp(email, code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60_000);

    await this.authRepo.createOtp(email, codeHash, requestIp, expiresAt);
    await this.mailer.sendOtp(email, code, OTP_EXPIRY_MINUTES);

    const isDemo = process.env.DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production';
    return {
      message: 'OTP sent',
      expiresInMinutes: OTP_EXPIRY_MINUTES,
      ...(isDemo ? { demoCode: code } : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const email = dto.email.trim().toLowerCase();
    const otp = await this.authRepo.findLatestActiveOtp(email);

    if (!otp || otp.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('OTP is invalid or expired');
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new UnauthorizedException('Maximum OTP verification attempts exceeded');
    }

    const expectedHash = Buffer.from(otp.codeHash, 'hex');
    const actualHash = Buffer.from(this.hashOtp(email, dto.code), 'hex');
    const isMatch = expectedHash.length === actualHash.length && crypto.timingSafeEqual(expectedHash, actualHash);

    if (!isMatch) {
      await this.authRepo.incrementOtpAttempts(otp.id);
      throw new UnauthorizedException('Invalid OTP code');
    }

    await this.authRepo.consumeOtp(otp.id);
    const user = await this.authRepo.upsertUserForLogin(email, dto.role, dto.name, dto.businessName);
    if (!user.isActive) {
      throw new UnauthorizedException('User account is disabled');
    }

    const rawRefresh = crypto.randomBytes(48).toString('hex');
    const refreshExpires = new Date(Date.now() + REFRESH_TOKEN_DAYS * 86_400_000);
    await this.authRepo.createRefreshToken(user.id, this.hashToken(rawRefresh), refreshExpires);

    const profile = this.toUserProfile(user);
    return {
      auth: { accessToken: this.signAccessToken(profile), user: profile },
      refreshToken: rawRefresh,
    };
  }

  async refresh(rawRefreshToken?: string): Promise<{ auth: AuthResponse; refreshToken: string }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    const stored = await this.authRepo.findRefreshTokenByHash(this.hashToken(rawRefreshToken));
    if (!stored || stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    if (stored.revokedAt) {
      await this.authRepo.revokeAllUserRefreshTokens(stored.userId);
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    if (!stored.user.isActive) {
      throw new UnauthorizedException('User account is disabled');
    }

    const nextRawRefresh = crypto.randomBytes(48).toString('hex');
    const nextExpires = new Date(Date.now() + REFRESH_TOKEN_DAYS * 86_400_000);
    await this.authRepo.rotateRefreshToken(stored.id, stored.userId, this.hashToken(nextRawRefresh), nextExpires);

    const profile = this.toUserProfile(stored.user);
    return {
      auth: { accessToken: this.signAccessToken(profile), user: profile },
      refreshToken: nextRawRefresh,
    };
  }

  async logout(rawRefreshToken?: string): Promise<{ success: true }> {
    if (rawRefreshToken) {
      const stored = await this.authRepo.findRefreshTokenByHash(this.hashToken(rawRefreshToken));
      if (stored && !stored.revokedAt) {
        await this.authRepo.revokeRefreshToken(stored.id);
      }
    }
    return { success: true };
  }
}
