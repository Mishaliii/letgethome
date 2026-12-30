import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import crypto from 'node:crypto';
import type {
  AuthResponse,
  OtpRequestResponse,
  OtpStatusResponse,
} from '@letgethome/types';
import { OtpPurpose } from '../../generated/prisma/enums.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthSecurityRepository } from './auth-security.repository.js';
import {
  type AuthUserShape,
  REFRESH_TOKEN_DAYS,
  formatUserProfile,
  hashOtpCode,
  hashRefreshToken,
  signUserAccessToken,
} from './auth-token.util.js';
import { AuthRepository } from './auth.repository.js';
import type { VerifyOtpDto } from './dto/auth.dto.js';
import { MAILER_PROVIDER, resolveActiveMailerKind, type MailerProvider } from './mailer.interface.js';

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RATE_WINDOW_MINUTES = 10;
const OTP_MAX_PER_EMAIL = 3;
const OTP_MAX_PER_IP = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepo: AuthRepository,
    private readonly securityRepo: AuthSecurityRepository,
    @Inject(MAILER_PROVIDER) private readonly mailer: MailerProvider,
    private readonly auditService: AuditService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async issueSession(user: AuthUserShape): Promise<{
    auth: AuthResponse;
    refreshToken: string;
  }> {
    const rawRefresh = crypto.randomBytes(48).toString('hex');
    const refreshExpires = new Date(Date.now() + REFRESH_TOKEN_DAYS * 86_400_000);
    await this.authRepo.createRefreshToken(user.id, hashRefreshToken(rawRefresh), refreshExpires);

    const profile = formatUserProfile(user);
    return {
      auth: { accessToken: signUserAccessToken(profile), user: profile },
      refreshToken: rawRefresh,
    };
  }

  async getOtpStatus(rawEmail: string): Promise<OtpStatusResponse> {
    const email = rawEmail.trim().toLowerCase();
    const mailerProvider = resolveActiveMailerKind();
    const latest = await this.authRepo.findLatestOtpByEmail(email);
    if (!latest) {
      return {
        email,
        retryAfterSeconds: 0,
        cooldownSeconds: OTP_COOLDOWN_SECONDS,
        nextResendAt: null,
        mailerProvider,
      };
    }

    const nextResendMs = latest.createdAt.getTime() + OTP_COOLDOWN_SECONDS * 1000;
    const remainingMs = nextResendMs - Date.now();
    const retryAfterSeconds = remainingMs > 0 ? Math.ceil(remainingMs / 1000) : 0;

    return {
      email,
      retryAfterSeconds,
      cooldownSeconds: OTP_COOLDOWN_SECONDS,
      nextResendAt: retryAfterSeconds > 0 ? new Date(nextResendMs).toISOString() : null,
      mailerProvider,
    };
  }

  async enforceOtpRateLimitsAndCooldown(email: string, requestIp: string): Promise<void> {
    const latest = await this.authRepo.findLatestOtpByEmail(email);
    if (latest) {
      const elapsedMs = Date.now() - latest.createdAt.getTime();
      const cooldownMs = OTP_COOLDOWN_SECONDS * 1000;
      if (elapsedMs < cooldownMs) {
        const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
        throw new HttpException(
          {
            message: `Please wait ${retryAfterSeconds}s before requesting another code`,
            retryAfterSeconds,
            cooldownSeconds: OTP_COOLDOWN_SECONDS,
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const windowStart = new Date(Date.now() - OTP_RATE_WINDOW_MINUTES * 60_000);
    const [emailCount, ipCount] = await Promise.all([
      this.authRepo.countRecentOtpsByEmail(email, windowStart),
      this.authRepo.countRecentOtpsByIp(requestIp, windowStart),
    ]);

    if (emailCount >= OTP_MAX_PER_EMAIL) {
      throw new HttpException(
        { message: 'Too many OTP requests for this email', retryAfterSeconds: OTP_RATE_WINDOW_MINUTES * 60 },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (ipCount >= OTP_MAX_PER_IP) {
      throw new HttpException(
        { message: 'Too many OTP requests from this IP', retryAfterSeconds: OTP_RATE_WINDOW_MINUTES * 60 },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async createAndEmailOtp(
    storageEmail: string,
    requestIp: string,
    purpose: OtpPurpose,
    deliveryEmail?: string,
  ): Promise<OtpRequestResponse> {
    const recipient = (deliveryEmail ?? storageEmail).trim().toLowerCase();
    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = hashOtpCode(storageEmail, code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60_000);

    const row = await this.authRepo.createOtp(storageEmail, codeHash, requestIp, expiresAt, purpose);
    try {
      await this.mailer.sendOtp(recipient, code, OTP_EXPIRY_MINUTES);
    } catch (err) {
      await this.authRepo.deleteOtpById(row.id);
      throw err;
    }

    const isDemo = process.env.DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production';
    return {
      message: 'OTP sent',
      expiresInMinutes: OTP_EXPIRY_MINUTES,
      retryAfterSeconds: OTP_COOLDOWN_SECONDS,
      cooldownSeconds: OTP_COOLDOWN_SECONDS,
      nextResendAt: new Date(Date.now() + OTP_COOLDOWN_SECONDS * 1000).toISOString(),
      mailerProvider: resolveActiveMailerKind(),
      ...(isDemo ? { demoCode: code } : {}),
    };
  }

  async createOpaqueOtpMarker(
    email: string,
    requestIp: string,
    purpose: OtpPurpose,
    sendNotice?: () => Promise<void>,
  ): Promise<{ nextResendAt: string }> {
    const unmatchableHash = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60_000);
    const row = await this.authRepo.createOtp(email, unmatchableHash, requestIp, expiresAt, purpose);
    if (sendNotice) {
      try {
        await sendNotice();
      } catch (err) {
        await this.authRepo.deleteOtpById(row.id);
        throw err;
      }
    }
    return { nextResendAt: new Date(Date.now() + OTP_COOLDOWN_SECONDS * 1000).toISOString() };
  }

  async requestOtp(rawEmail: string, requestIp: string): Promise<OtpRequestResponse> {
    const email = rawEmail.trim().toLowerCase();
    await this.enforceOtpRateLimitsAndCooldown(email, requestIp);
    return this.createAndEmailOtp(email, requestIp, OtpPurpose.LOGIN);
  }

  async verifyOtpCode(email: string, code: string, purposes: OtpPurpose[]) {
    const otp = await this.authRepo.findLatestActiveOtp(email, purposes);

    if (!otp || otp.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('OTP is invalid or expired');
    }
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new UnauthorizedException('Maximum OTP verification attempts exceeded');
    }

    const expectedHash = Buffer.from(otp.codeHash, 'hex');
    const actualHash = Buffer.from(hashOtpCode(email, code), 'hex');
    const isMatch = expectedHash.length === actualHash.length && crypto.timingSafeEqual(expectedHash, actualHash);

    if (!isMatch) {
      await this.authRepo.incrementOtpAttempts(otp.id);
      throw new UnauthorizedException('Invalid OTP code');
    }

    return otp;
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const email = dto.email.trim().toLowerCase();
    const requestedRole = dto.portalRole ?? dto.role;
    const otp = await this.verifyOtpCode(email, dto.code, [OtpPurpose.LOGIN, OtpPurpose.SIGNUP]);

    if (otp.purpose === OtpPurpose.SIGNUP) {
      const completed = await this.securityRepo.completePendingSignupVerification(email, otp.id, requestedRole);
      if (!completed) {
        throw new UnauthorizedException('OTP is invalid or expired');
      }
      if (!completed.user.isActive) {
        throw new UnauthorizedException('User account is disabled');
      }
      if (completed.created) {
        await this.auditService.record({
          actorId: completed.user.id,
          action: 'AUTH_SIGNUP',
          entityType: 'user',
          entityId: completed.user.id,
          metadata: { role: completed.user.role },
        });
        if (completed.referralCode) {
          await this.eventEmitter.emitAsync('auth.user_signed_up', {
            userId: completed.user.id,
            referralCode: completed.referralCode,
          });
        }
        if (completed.user.role === 'OWNER') {
          await this.eventEmitter.emitAsync('auth.owner_signed_up', {
            userId: completed.user.id,
            name: completed.user.name,
            email: completed.user.email,
            phone: completed.user.phone,
            businessName: completed.user.ownerProfile?.businessName ?? `${completed.user.name}'s Stays`,
          });
        }
      }
      return this.issueSession(completed.user);
    }

    const user = await this.authRepo.upsertUserForLogin(email, requestedRole, dto.name, dto.businessName);
    await this.authRepo.consumeOtp(otp.id);
    if (!user.isActive) {
      throw new UnauthorizedException('User account is disabled');
    }
    return this.issueSession(user);
  }

  async refresh(rawRefreshToken?: string): Promise<{ auth: AuthResponse; refreshToken: string }> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    const stored = await this.authRepo.findRefreshTokenByHash(hashRefreshToken(rawRefreshToken));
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
    await this.authRepo.rotateRefreshToken(stored.id, stored.userId, hashRefreshToken(nextRawRefresh), nextExpires);

    const profile = formatUserProfile(stored.user);
    return {
      auth: { accessToken: signUserAccessToken(profile), user: profile },
      refreshToken: nextRawRefresh,
    };
  }

  async logout(rawRefreshToken?: string): Promise<{ success: true }> {
    if (rawRefreshToken) {
      const stored = await this.authRepo.findRefreshTokenByHash(hashRefreshToken(rawRefreshToken));
      if (stored && !stored.revokedAt) {
        await this.authRepo.revokeRefreshToken(stored.id);
      }
    }
    return { success: true };
  }
}
