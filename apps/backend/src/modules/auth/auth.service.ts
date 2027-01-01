import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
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
import {
  formatOtpRequestResponse,
  matchAnyActiveOtp,
  OTP_COOLDOWN_SECONDS,
  OTP_EXPIRY_MINUTES,
  OTP_MAX_PER_EMAIL,
  OTP_MAX_PER_IP,
  OTP_RATE_WINDOW_MINUTES,
} from './auth-otp.helper.js';
import { MAILER_PROVIDER, resolveActiveMailerKind, type MailerProvider } from './mailer.interface.js';

export { OTP_COOLDOWN_SECONDS, OTP_EXPIRY_MINUTES };

export function isDemoAccountsEnabled(): boolean {
  return process.env.DEMO_ACCOUNTS?.trim().toLowerCase() === 'true' && process.env.NODE_ENV !== 'production';
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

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
      return { email, retryAfterSeconds: 0, cooldownSeconds: OTP_COOLDOWN_SECONDS, nextResendAt: null, mailerProvider };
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
          { message: `Please wait ${retryAfterSeconds}s before requesting another code`, retryAfterSeconds, cooldownSeconds: OTP_COOLDOWN_SECONDS },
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
      throw new HttpException({ message: 'Too many OTP requests for this email', retryAfterSeconds: OTP_RATE_WINDOW_MINUTES * 60 }, HttpStatus.TOO_MANY_REQUESTS);
    }
    if (ipCount >= OTP_MAX_PER_IP) {
      throw new HttpException({ message: 'Too many OTP requests from this IP', retryAfterSeconds: OTP_RATE_WINDOW_MINUTES * 60 }, HttpStatus.TOO_MANY_REQUESTS);
    }
  }

  async findIdempotentOtpResponse(
    storageEmail: string,
    purpose: OtpPurpose,
    clientRequestId?: string,
  ): Promise<OtpRequestResponse | null> {
    const reqId = clientRequestId?.trim();
    if (!reqId) return null;
    const existing = await this.authRepo.findOtpByClientRequestId(storageEmail, purpose, reqId);
    if (!existing || existing.consumedAt || existing.expiresAt.getTime() <= Date.now()) return null;
    return formatOtpRequestResponse(existing.createdAt);
  }

  async createAndEmailOtp(
    storageEmail: string,
    requestIp: string,
    purpose: OtpPurpose,
    deliveryEmail?: string,
    clientRequestId?: string,
  ): Promise<OtpRequestResponse> {
    const cleanReqId = clientRequestId?.trim() || undefined;
    const replay = await this.findIdempotentOtpResponse(storageEmail, purpose, cleanReqId);
    if (replay) return replay;

    const recipient = (deliveryEmail ?? storageEmail).trim().toLowerCase();
    const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHash = hashOtpCode(storageEmail, code);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60_000);

    let row;
    try {
      row = await this.authRepo.createOtp(storageEmail, codeHash, requestIp, expiresAt, purpose, cleanReqId);
    } catch (err: unknown) {
      if (cleanReqId && (err as { code?: string })?.code === 'P2002') {
        const won = await this.findIdempotentOtpResponse(storageEmail, purpose, cleanReqId);
        if (won) return won;
      }
      throw err;
    }

    try { await this.mailer.sendOtp(recipient, code, OTP_EXPIRY_MINUTES); } catch (err) {
      await this.authRepo.deleteOtpById(row.id);
      throw err;
    }

    const activeCount = await this.authRepo.countRecentOtpsByEmail(storageEmail, new Date(Date.now() - OTP_RATE_WINDOW_MINUTES * 60_000));
    this.logger.log(`Issued OTP (purpose=${purpose}, recentCount=${activeCount})`);
    const isDemoMode = process.env.DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production';
    return formatOtpRequestResponse(row.createdAt, isDemoMode ? code : undefined);
  }

  async createOpaqueOtpMarker(email: string, requestIp: string, purpose: OtpPurpose, sendNotice?: () => Promise<void>, clientRequestId?: string): Promise<{ nextResendAt: string; sentAt: string }> {
    const cleanReqId = clientRequestId?.trim() || undefined;
    const existing = cleanReqId ? await this.authRepo.findOtpByClientRequestId(email, purpose, cleanReqId) : null;
    if (existing) {
      return { nextResendAt: new Date(existing.createdAt.getTime() + OTP_COOLDOWN_SECONDS * 1000).toISOString(), sentAt: existing.createdAt.toISOString() };
    }
    const unmatchableHash = crypto.randomBytes(32).toString('hex');
    const row = await this.authRepo.createOtp(email, unmatchableHash, requestIp, new Date(Date.now() + OTP_EXPIRY_MINUTES * 60_000), purpose, cleanReqId);
    if (sendNotice) {
      try { await sendNotice(); } catch (err) { await this.authRepo.deleteOtpById(row.id); throw err; }
    }
    return { nextResendAt: new Date(row.createdAt.getTime() + OTP_COOLDOWN_SECONDS * 1000).toISOString(), sentAt: row.createdAt.toISOString() };
  }

  async requestOtp(rawEmail: string, requestIp: string, clientRequestId?: string): Promise<OtpRequestResponse> {
    const email = rawEmail.trim().toLowerCase();
    const user = await this.authRepo.findUserByEmail(email);
    if (user?.isDemo) {
      if (!isDemoAccountsEnabled()) throw new UnauthorizedException('Demo accounts are disabled');
      throw new BadRequestException('Demo accounts sign in with password only');
    }
    const replay = await this.findIdempotentOtpResponse(email, OtpPurpose.LOGIN, clientRequestId);
    if (replay) return replay;

    await this.enforceOtpRateLimitsAndCooldown(email, requestIp);
    return this.createAndEmailOtp(email, requestIp, OtpPurpose.LOGIN, undefined, clientRequestId);
  }

  async verifyOtpCode(email: string, code: string, purposes: OtpPurpose[]) {
    const candidates = await this.authRepo.findRecentActiveOtps(email, purposes, 3);
    if (candidates.length === 0) throw new UnauthorizedException('OTP is invalid or expired');

    const check = matchAnyActiveOtp(email, code, candidates, hashOtpCode);
    if (check.status === 'locked') throw new UnauthorizedException('Maximum OTP verification attempts exceeded');
    if (check.status === 'mismatch') {
      await this.authRepo.incrementOtpAttempts(check.latestId);
      this.logger.warn(`OTP verification failed (checkedActiveCount=${check.eligibleCount})`);
      throw new UnauthorizedException('Invalid OTP code');
    }
    return candidates.find((c) => c.id === check.otp.id)!;
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const email = dto.email.trim().toLowerCase();
    const requestedRole = dto.portalRole ?? dto.role;
    const otp = await this.verifyOtpCode(email, dto.code, [OtpPurpose.LOGIN, OtpPurpose.SIGNUP]);

    if (otp.purpose === OtpPurpose.SIGNUP) {
      const completed = await this.securityRepo.completePendingSignupVerification(email, otp.id, requestedRole);
      if (!completed) throw new UnauthorizedException('OTP is invalid or expired');
      if (!completed.user.isActive) throw new UnauthorizedException('User account is disabled');
      if (completed.user.isDemo && !isDemoAccountsEnabled()) throw new UnauthorizedException('Demo accounts are disabled');
      if (completed.created) {
        await this.auditService.record({ actorId: completed.user.id, action: 'AUTH_SIGNUP', entityType: 'user', entityId: completed.user.id, metadata: { role: completed.user.role } });
        if (completed.referralCode) await this.eventEmitter.emitAsync('auth.user_signed_up', { userId: completed.user.id, referralCode: completed.referralCode });
        if (completed.user.role === 'OWNER') {
          await this.eventEmitter.emitAsync('auth.owner_signed_up', {
            userId: completed.user.id, name: completed.user.name, email: completed.user.email, phone: completed.user.phone,
            businessName: completed.user.ownerProfile?.businessName ?? `${completed.user.name}'s Stays`,
          });
        }
      }
      return this.issueSession(completed.user);
    }

    const user = await this.authRepo.upsertUserForLogin(email, requestedRole, dto.name, dto.businessName);
    await this.authRepo.consumeOtp(otp.id, email, [OtpPurpose.LOGIN, OtpPurpose.SIGNUP]);
    if (!user.isActive) throw new UnauthorizedException('User account is disabled');
    if (user.isDemo && !isDemoAccountsEnabled()) throw new UnauthorizedException('Demo accounts are disabled');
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
