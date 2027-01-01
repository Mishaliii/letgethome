import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UserRole, type AuthResponse, type OtpRequestResponse } from '@letgethome/types';
import { OtpPurpose } from '../../generated/prisma/enums.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthLockoutService } from './auth-lockout.service.js';
import {
  buildCrossRoleSignupMessage,
  buildWrongPortalLoginMessage,
} from './auth-role-message.util.js';
import { AuthSecurityRepository } from './auth-security.repository.js';
import { AuthRepository } from './auth.repository.js';
import { sendSignupNoticeMail } from './auth-otp.helper.js';
import {
  AuthService,
  isDemoAccountsEnabled,
  OTP_COOLDOWN_SECONDS,
  OTP_EXPIRY_MINUTES,
} from './auth.service.js';
import type {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginPasswordDto,
  ResetPasswordDto,
  SetPasswordDto,
  SignupDto,
} from './dto/auth.dto.js';
import { MAILER_PROVIDER, resolveActiveMailerKind, type MailerProvider } from './mailer.interface.js';
import {
  hashPassword,
  validatePasswordPolicy,
  verifyDummyPassword,
  verifyPassword,
} from './password-policy.js';

const PENDING_SIGNUP_TTL_MINUTES = 30;

@Injectable()
export class AuthPasswordService {
  constructor(
    private readonly authRepo: AuthRepository,
    private readonly securityRepo: AuthSecurityRepository,
    private readonly lockoutService: AuthLockoutService,
    private readonly authService: AuthService,
    @Inject(MAILER_PROVIDER) private readonly mailer: MailerProvider,
    private readonly auditService: AuditService,
  ) {}

  async signup(dto: SignupDto, requestIp: string): Promise<OtpRequestResponse> {
    const email = dto.email.trim().toLowerCase();
    const name = dto.name.trim();
    const role = dto.role === UserRole.OWNER ? UserRole.OWNER : UserRole.GUEST;
    const phone = dto.phone?.trim() || undefined;
    const businessName = dto.businessName?.trim() || undefined;

    if (role === UserRole.OWNER) {
      if (!businessName || businessName.length < 2) {
        throw new BadRequestException('Business or homestay name is required for owner accounts');
      }
      if (!phone) {
        throw new BadRequestException('Phone number is required for owner accounts');
      }
    }

    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }
    validatePasswordPolicy(dto.password, { role, email, name });

    const existing = await this.authRepo.findUserByEmail(email);
    if (existing && existing.role !== role) {
      throw new ConflictException(buildCrossRoleSignupMessage(existing.role, role));
    }

    if (phone && !existing) {
      const phoneOwner = await this.authRepo.findUserByPhone(phone);
      if (phoneOwner) {
        throw new ConflictException('Phone number is already linked to another account');
      }
    }

    const signupReplay = await this.authService.findIdempotentOtpResponse(
      email,
      OtpPurpose.SIGNUP,
      dto.clientRequestId,
    );
    if (signupReplay) return signupReplay;

    await this.authService.enforceOtpRateLimitsAndCooldown(email, requestIp);
    const passwordHash = await hashPassword(dto.password);

    if (existing) {
      const marker = await this.authService.createOpaqueOtpMarker(
        email,
        requestIp,
        OtpPurpose.SIGNUP,
        () => sendSignupNoticeMail(this.mailer, email),
        dto.clientRequestId,
      );
      return {
        message: 'Verification code sent to your email',
        expiresInMinutes: OTP_EXPIRY_MINUTES,
        retryAfterSeconds: OTP_COOLDOWN_SECONDS,
        cooldownSeconds: OTP_COOLDOWN_SECONDS,
        nextResendAt: marker.nextResendAt,
        sentAt: marker.sentAt,
        mailerProvider: resolveActiveMailerKind(),
      };
    }

    await this.securityRepo.upsertPendingSignup({
      email, name, phone, passwordHash, role, businessName,
      referralCode: dto.referralCode?.trim().toUpperCase() || undefined,
      expiresAt: new Date(Date.now() + PENDING_SIGNUP_TTL_MINUTES * 60_000),
    });

    return this.authService.createAndEmailOtp(email, requestIp, OtpPurpose.SIGNUP, undefined, dto.clientRequestId);
  }

  async loginWithPassword(
    dto: LoginPasswordDto,
    requestIp: string,
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const email = dto.email.trim().toLowerCase();
    await this.lockoutService.ensureNotLocked(email, requestIp);

    const user = await this.authRepo.findUserByEmail(email);
    if (!user || !user.passwordHash) {
      await verifyDummyPassword(dto.password);
      await this.lockoutService.recordFailure(
        email,
        requestIp,
        user?.id,
        user ? 'no_password_set' : 'unknown_email',
      );
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await verifyPassword(user.passwordHash, dto.password);
    if (!valid) {
      await this.lockoutService.recordFailure(email, requestIp, user.id, 'wrong_password');
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.isDemo && !isDemoAccountsEnabled()) {
      throw new UnauthorizedException('Demo accounts are disabled');
    }
    if (!user.isActive) throw new UnauthorizedException('User account is disabled');

    if (user.role === UserRole.ADMIN) {
      throw new ConflictException(buildWrongPortalLoginMessage(UserRole.ADMIN));
    }
    if (dto.expectedRole && user.role !== dto.expectedRole) {
      throw new ConflictException(buildWrongPortalLoginMessage(user.role));
    }

    await this.lockoutService.clearEmailLockout(email);
    return this.authService.issueSession(user);
  }

  async forgotPassword(dto: ForgotPasswordDto, requestIp: string): Promise<OtpRequestResponse> {
    const email = dto.email.trim().toLowerCase();
    const replay = await this.authService.findIdempotentOtpResponse(
      email,
      OtpPurpose.PASSWORD_RESET,
      dto.clientRequestId,
    );
    if (replay) {
      return {
        ...replay,
        message: 'If an account exists for this email, a reset code has been sent.',
      };
    }

    await this.authService.enforceOtpRateLimitsAndCooldown(email, requestIp);
    const user = await this.authRepo.findUserByEmail(email);
    if (!user || !user.isActive) {
      const marker = await this.authService.createOpaqueOtpMarker(email, requestIp, OtpPurpose.PASSWORD_RESET, undefined, dto.clientRequestId);
      return {
        message: 'If an account exists for this email, a reset code has been sent.',
        expiresInMinutes: OTP_EXPIRY_MINUTES,
        retryAfterSeconds: OTP_COOLDOWN_SECONDS,
        cooldownSeconds: OTP_COOLDOWN_SECONDS,
        nextResendAt: marker.nextResendAt,
        sentAt: marker.sentAt,
        mailerProvider: resolveActiveMailerKind(),
      };
    }

    const sent = await this.authService.createAndEmailOtp(email, requestIp, OtpPurpose.PASSWORD_RESET, undefined, dto.clientRequestId);
    return { ...sent, message: 'If an account exists for this email, a reset code has been sent.' };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ success: true; message: string }> {
    const email = dto.email.trim().toLowerCase();
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const otp = await this.authService.verifyOtpCode(email, dto.code, [OtpPurpose.PASSWORD_RESET]);
    const user = await this.authRepo.findUserByEmail(email);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('OTP is invalid or expired');
    }
    if (dto.portalRole && user.role !== dto.portalRole) {
      throw new ConflictException(buildWrongPortalLoginMessage(user.role));
    }

    const policyRole = dto.portalRole ?? UserRole.GUEST;
    validatePasswordPolicy(dto.password, { role: policyRole, email: user.email, name: user.name });
    const passwordHash = await hashPassword(dto.password);

    await this.authRepo.consumeOtp(otp.id, email, [OtpPurpose.PASSWORD_RESET]);
    await this.authRepo.updateUserPasswordAndRevokeTokens(user.id, passwordHash);
    await this.lockoutService.clearEmailLockout(email);

    await this.auditService.record({
      actorId: user.id,
      action: 'AUTH_PASSWORD_RESET',
      entityType: 'user',
      entityId: user.id,
    });

    return { success: true, message: 'Password updated. Please sign in with your new password.' };
  }

  async setPassword(
    userId: string,
    dto: SetPasswordDto,
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }
    const user = await this.authRepo.findUserProfileById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is disabled');
    }
    if (user.passwordHash) {
      throw new BadRequestException('Password is already set. Use change password instead.');
    }

    validatePasswordPolicy(dto.password, { role: user.role, email: user.email, name: user.name });
    const passwordHash = await hashPassword(dto.password);
    const updated = await this.authRepo.updateUserPasswordAndRevokeTokens(user.id, passwordHash);

    await this.auditService.record({
      actorId: user.id,
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'user',
      entityId: user.id,
      metadata: { initialSetup: true },
    });

    return this.authService.issueSession(updated);
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<{ success: true }> {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }
    const user = await this.authRepo.findUserProfileById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User account is disabled');
    }
    if (!user.passwordHash) {
      throw new BadRequestException('No password set yet. Use set password instead.');
    }

    const valid = await verifyPassword(user.passwordHash, dto.currentPassword);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.password) {
      throw new BadRequestException('New password must be different from current password');
    }

    validatePasswordPolicy(dto.password, { role: user.role, email: user.email, name: user.name });
    const passwordHash = await hashPassword(dto.password);
    await this.authRepo.updateUserPasswordAndRevokeTokens(user.id, passwordHash);

    await this.auditService.record({
      actorId: user.id,
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'user',
      entityId: user.id,
      metadata: { initialSetup: false },
    });

    return { success: true };
  }
}
