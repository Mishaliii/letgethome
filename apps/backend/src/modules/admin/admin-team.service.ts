import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import {
  type AdminEmailChangeRequestResponse,
  type AdminTeamMemberItem,
  type AdminUnlockLoginResponse,
  type AuthResponse,
  type CreateAdminTeamResponse,
  UserRole,
} from '@letgethome/types';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { OtpPurpose } from '../../generated/prisma/enums.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthLockoutService } from '../auth/auth-lockout.service.js';
import { AuthService, OTP_EXPIRY_MINUTES } from '../auth/auth.service.js';
import { hashPassword, validatePasswordPolicy, verifyPassword } from '../auth/password-policy.js';
import { AdminOpsService } from './admin-ops.service.js';
import { AdminTeamRepository } from './admin-team.repository.js';

function generateTemporaryAdminPassword(email: string, name: string): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const special = '!@#$%^&*';
  const all = upper + lower + digits + special;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const chars = [
      upper[crypto.randomInt(0, upper.length)],
      lower[crypto.randomInt(0, lower.length)],
      digits[crypto.randomInt(0, digits.length)],
      special[crypto.randomInt(0, special.length)],
    ];
    while (chars.length < 14) {
      chars.push(all[crypto.randomInt(0, all.length)]);
    }
    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = crypto.randomInt(0, i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    const candidate = chars.join('');
    try {
      validatePasswordPolicy(candidate, { role: UserRole.ADMIN, email, name });
      return candidate;
    } catch {
      // Retry if candidate accidentally matched heuristics
    }
  }
  return `Lgh${crypto.randomBytes(6).toString('hex')}!9A`;
}

@Injectable()
export class AdminTeamService {
  constructor(
    private readonly repo: AdminTeamRepository,
    private readonly ops: AdminOpsService,
    private readonly authService: AuthService,
    private readonly lockoutService: AuthLockoutService,
    private readonly audit: AuditService,
  ) {}

  async listTeam(): Promise<AdminTeamMemberItem[]> {
    const rows = await this.repo.listAdmins();
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      isActive: r.isActive,
      isDemo: r.isDemo,
      mustChangePassword: r.mustChangePassword,
      emailVerifiedAt: r.emailVerifiedAt ? r.emailVerifiedAt.toISOString() : null,
      passwordChangedAt: r.passwordChangedAt ? r.passwordChangedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      activeSessionCount: r.activeSessionCount,
    }));
  }

  async createAdmin(
    actorId: string,
    rawName: string,
    rawEmail: string,
  ): Promise<CreateAdminTeamResponse> {
    const name = sanitizePlainText(rawName).slice(0, 80);
    const email = rawEmail.trim().toLowerCase();
    if (name.length < 2) throw new BadRequestException('Admin name must be at least 2 characters');

    const existing = await this.repo.findUserByEmail(email);
    if (existing) {
      throw new ConflictException(`An account already exists with email ${email}`);
    }

    const temporaryPassword = generateTemporaryAdminPassword(email, name);
    const passwordHash = await hashPassword(temporaryPassword);
    const referralCode = `LGH${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const created = await this.repo.createAdminUser({
      name,
      email,
      passwordHash,
      referralCode,
    });

    await this.audit.record({
      actorId,
      action: 'ADMIN_TEAM_CREATED',
      entityType: 'User',
      entityId: created.id,
      metadata: { email, name },
    });

    return {
      admin: {
        id: created.id,
        name: created.name,
        email: created.email,
        isActive: created.isActive,
        mustChangePassword: created.mustChangePassword,
        emailVerifiedAt: created.emailVerifiedAt ? created.emailVerifiedAt.toISOString() : null,
        passwordChangedAt: created.passwordChangedAt ? created.passwordChangedAt.toISOString() : null,
        createdAt: created.createdAt.toISOString(),
        activeSessionCount: 0,
      },
      temporaryPassword,
    };
  }

  async setAdminStatus(actorId: string, targetId: string, isActive: boolean, reason?: string) {
    const target = await this.repo.findUserById(targetId);
    if (!target || target.role !== 'ADMIN') {
      throw new NotFoundException('Admin account not found');
    }
    const updated = await this.ops.setUserStatus(actorId, targetId, isActive, reason);
    await this.audit.record({
      actorId,
      action: 'ADMIN_TEAM_STATUS_UPDATED',
      entityType: 'User',
      entityId: targetId,
      metadata: {
        isActive,
        reason: reason ? sanitizePlainText(reason).slice(0, 300) : undefined,
      },
    });
    return updated;
  }

  async requestEmailChange(
    adminUserId: string,
    rawNewEmail: string,
    currentPassword: string,
    requestIp: string,
    clientRequestId?: string,
  ): Promise<AdminEmailChangeRequestResponse> {
    const user = await this.repo.findUserById(adminUserId);
    if (!user || user.role !== 'ADMIN' || !user.isActive) {
      throw new UnauthorizedException('Admin session is invalid');
    }
    if (user.isDemo) {
      throw new BadRequestException('Demo admin email cannot be changed');
    }
    if (!user.passwordHash || !(await verifyPassword(user.passwordHash, currentPassword))) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const newEmail = rawNewEmail.trim().toLowerCase();
    if (newEmail === user.email) {
      throw new BadRequestException('New email must be different from your current email');
    }
    const taken = await this.repo.findUserByEmail(newEmail);
    if (taken) {
      throw new ConflictException(`Email ${newEmail} is already linked to another account`);
    }

    const replay = await this.authService.findIdempotentOtpResponse(
      newEmail,
      OtpPurpose.EMAIL_CHANGE,
      clientRequestId,
    );
    if (!replay) {
      await this.authService.enforceOtpRateLimitsAndCooldown(newEmail, requestIp);
    }
    const otpRes =
      replay ??
      (await this.authService.createAndEmailOtp(
        newEmail,
        requestIp,
        OtpPurpose.EMAIL_CHANGE,
        newEmail,
        clientRequestId,
      ));

    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_EMAIL_CHANGE_REQUESTED',
      entityType: 'User',
      entityId: adminUserId,
      metadata: { previousEmail: user.email, newEmail },
    });

    return {
      message: otpRes.message,
      newEmail,
      expiresInMinutes: otpRes.expiresInMinutes,
      retryAfterSeconds: otpRes.retryAfterSeconds,
      mailerProvider: otpRes.mailerProvider ?? 'console',
      ...(otpRes.demoCode ? { demoCode: otpRes.demoCode } : {}),
    };
  }

  async confirmEmailChange(
    adminUserId: string,
    rawNewEmail: string,
    code: string,
  ): Promise<{ auth: AuthResponse; refreshToken: string }> {
    const user = await this.repo.findUserById(adminUserId);
    if (!user || user.role !== 'ADMIN' || !user.isActive) {
      throw new UnauthorizedException('Admin session is invalid');
    }

    const newEmail = rawNewEmail.trim().toLowerCase();
    const since = new Date(Date.now() - OTP_EXPIRY_MINUTES * 60_000);
    const requestedByMe = await this.repo.hasRecentEmailChangeRequest(adminUserId, newEmail, since);
    if (!requestedByMe) {
      throw new BadRequestException('No pending email change request for that address');
    }

    const taken = await this.repo.findUserByEmail(newEmail);
    if (taken) {
      throw new ConflictException(`Email ${newEmail} is already linked to another account`);
    }

    const otp = await this.authService.verifyOtpCode(newEmail, code.trim(), [OtpPurpose.EMAIL_CHANGE]);
    const updatedUser = await this.repo.completeEmailChange(adminUserId, newEmail, otp.id);

    await this.audit.record({
      actorId: adminUserId,
      action: 'ADMIN_EMAIL_CHANGED',
      entityType: 'User',
      entityId: adminUserId,
      metadata: { previousEmail: user.email, newEmail },
    });

    return this.authService.issueSession(updatedUser);
  }

  async unlockUserLoginById(actorId: string, userId: string): Promise<AdminUnlockLoginResponse> {
    const user = await this.repo.findUserById(userId);
    if (!user) throw new NotFoundException('User not found');
    return this.unlockEmail(actorId, user.email, user.id);
  }

  async unlockUserLoginByEmail(actorId: string, rawEmail: string): Promise<AdminUnlockLoginResponse> {
    const email = rawEmail.trim().toLowerCase();
    const user = await this.repo.findUserByEmail(email);
    return this.unlockEmail(actorId, email, user?.id ?? email);
  }

  private async unlockEmail(actorId: string, email: string, entityId: string): Promise<AdminUnlockLoginResponse> {
    const cleared = await this.lockoutService.clearEmailLockout(email);
    await this.audit.record({
      actorId,
      action: 'ADMIN_USER_LOGIN_UNLOCKED',
      entityType: 'User',
      entityId,
      metadata: { email, hadLockout: Boolean(cleared) },
    });
    return { email, unlocked: true };
  }
}
