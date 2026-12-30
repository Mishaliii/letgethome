import { Injectable, UnauthorizedException } from '@nestjs/common';
import {
  UserRole,
  type AdminLoginStartResponse,
  type AuthResponse,
  type OtpRequestResponse,
} from '@letgethome/types';
import { OtpPurpose } from '../../generated/prisma/enums.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthLockoutService } from './auth-lockout.service.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { signAdminChallengeToken, verifyAdminChallengeToken } from './auth-token.util.js';
import type { AdminLoginStartDto, AdminLoginVerifyDto } from './dto/auth.dto.js';
import { verifyDummyPassword, verifyPassword } from './password-policy.js';

export function isAdminOtpRequired(): boolean {
  return process.env.ADMIN_REQUIRE_OTP?.trim().toLowerCase() !== 'false';
}

export function resolveAdminOtpRecipient(adminLoginEmail: string): string {
  const configured = process.env.ADMIN_OTP_EMAIL?.trim().toLowerCase();
  if (configured && configured.includes('@')) return configured;
  return adminLoginEmail.trim().toLowerCase();
}

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  return `${local.slice(0, 2)}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
}

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly authRepo: AuthRepository,
    private readonly lockoutService: AuthLockoutService,
    private readonly authService: AuthService,
    private readonly auditService: AuditService,
  ) {}

  async startLogin(
    dto: AdminLoginStartDto,
    requestIp: string,
  ): Promise<AdminLoginStartResponse & { refreshToken?: string }> {
    const email = dto.email.trim().toLowerCase();
    await this.lockoutService.ensureNotLocked(email, requestIp);

    const user = await this.authRepo.findUserByEmail(email);
    const passwordMatches = user?.passwordHash
      ? await verifyPassword(user.passwordHash, dto.password)
      : (await verifyDummyPassword(dto.password), false);

    const isEligibleAdmin = Boolean(
      user && user.passwordHash && user.role === UserRole.ADMIN && user.isActive && passwordMatches,
    );

    if (!isEligibleAdmin || !user) {
      await this.lockoutService.recordFailure(
        email,
        requestIp,
        user?.id,
        'admin_invalid_credentials',
      );
      await this.auditService.record({
        actorId: user?.id ?? undefined,
        action: 'AUTH_ADMIN_LOGIN',
        entityType: 'user',
        entityId: user?.id ?? email,
        metadata: { success: false, stage: 'password', reason: 'invalid_credentials' },
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!isAdminOtpRequired()) {
      await this.lockoutService.clearEmailLockout(user.email);
      await this.auditService.record({
        actorId: user.id,
        action: 'AUTH_ADMIN_LOGIN',
        entityType: 'user',
        entityId: user.id,
        metadata: { success: true, otpSkipped: true, mustChangePassword: user.mustChangePassword },
      });
      const { auth, refreshToken } = await this.authService.issueSession(user);
      return {
        requiresOtp: false,
        auth,
        refreshToken,
        message: 'Signed in as admin.',
      };
    }

    const deliveryEmail = resolveAdminOtpRecipient(user.email);
    await this.authService.enforceOtpRateLimitsAndCooldown(user.email, requestIp);
    const otpResponse = await this.authService.createAndEmailOtp(
      user.email,
      requestIp,
      OtpPurpose.LOGIN,
      deliveryEmail,
    );
    const challengeToken = signAdminChallengeToken({ id: user.id, email: user.email });

    return {
      ...otpResponse,
      requiresOtp: true,
      challengeToken,
      otpTargetHint: maskEmailAddress(deliveryEmail),
    };
  }

  async resendOtp(challengeToken: string, requestIp: string): Promise<OtpRequestResponse> {
    const claims = verifyAdminChallengeToken(challengeToken);
    if (!claims) {
      throw new UnauthorizedException('Admin verification session expired. Please sign in again.');
    }
    const user = await this.authRepo.findUserByEmail(claims.email);
    if (!user || user.id !== claims.sub || user.role !== UserRole.ADMIN || !user.isActive) {
      throw new UnauthorizedException('Admin verification session is invalid.');
    }

    const deliveryEmail = resolveAdminOtpRecipient(user.email);
    await this.authService.enforceOtpRateLimitsAndCooldown(user.email, requestIp);
    return this.authService.createAndEmailOtp(
      user.email,
      requestIp,
      OtpPurpose.LOGIN,
      deliveryEmail,
    );
  }

  async verifyLogin(
    dto: AdminLoginVerifyDto,
    _requestIp: string,
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const claims = verifyAdminChallengeToken(dto.challengeToken);
    if (!claims) {
      throw new UnauthorizedException('Admin verification session expired. Please sign in again.');
    }

    const user = await this.authRepo.findUserByEmail(claims.email);
    if (!user || user.id !== claims.sub || user.role !== UserRole.ADMIN || !user.isActive) {
      throw new UnauthorizedException('Admin verification session is invalid.');
    }

    let otp;
    try {
      otp = await this.authService.verifyOtpCode(user.email, dto.code, [OtpPurpose.LOGIN]);
    } catch (err) {
      await this.auditService.record({
        actorId: user.id,
        action: 'AUTH_ADMIN_LOGIN',
        entityType: 'user',
        entityId: user.id,
        metadata: { success: false, stage: 'otp', reason: 'invalid_or_expired_otp' },
      });
      throw err;
    }

    await this.authRepo.consumeOtp(otp.id);
    await this.lockoutService.clearEmailLockout(user.email);

    await this.auditService.record({
      actorId: user.id,
      action: 'AUTH_ADMIN_LOGIN',
      entityType: 'user',
      entityId: user.id,
      metadata: { success: true, mustChangePassword: user.mustChangePassword },
    });

    return this.authService.issueSession(user);
  }
}
