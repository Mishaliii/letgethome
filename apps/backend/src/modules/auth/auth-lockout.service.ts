import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { AuthSecurityRepository } from './auth-security.repository.js';

const EMAIL_LOCKOUT_THRESHOLD = 5;
const IP_LOCKOUT_THRESHOLD = 10;
const LOCKOUT_WINDOW_MS = 15 * 60_000;
const LOCKOUT_DURATION_MS = 15 * 60_000;

@Injectable()
export class AuthLockoutService {
  constructor(
    private readonly securityRepo: AuthSecurityRepository,
    private readonly auditService: AuditService,
  ) {}

  async ensureNotLocked(email: string, requestIp: string): Promise<void> {
    const nowMs = Date.now();
    const [emailAttempt, ipAttempt] = await Promise.all([
      this.securityRepo.findLoginAttempt(`email:${email}`),
      this.securityRepo.findLoginAttempt(`ip:${requestIp}`),
    ]);

    const lockedUntilMs = Math.max(
      emailAttempt?.lockedUntil?.getTime() ?? 0,
      ipAttempt?.lockedUntil?.getTime() ?? 0,
    );
    if (lockedUntilMs > nowMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((lockedUntilMs - nowMs) / 1000));
      throw new HttpException(
        {
          message: `Too many failed login attempts. Try again in ${Math.ceil(retryAfterSeconds / 60)} minutes.`,
          retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async recordFailure(
    email: string,
    requestIp: string,
    userId?: string,
    reason = 'invalid_credentials',
  ): Promise<void> {
    const [emailState, ipState] = await Promise.all([
      this.securityRepo.recordFailedLoginAttempt(
        `email:${email}`,
        EMAIL_LOCKOUT_THRESHOLD,
        LOCKOUT_WINDOW_MS,
        LOCKOUT_DURATION_MS,
      ),
      this.securityRepo.recordFailedLoginAttempt(
        `ip:${requestIp}`,
        IP_LOCKOUT_THRESHOLD,
        LOCKOUT_WINDOW_MS,
        LOCKOUT_DURATION_MS,
      ),
    ]);

    await this.auditService.record({
      actorId: userId,
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'auth',
      entityId: userId ?? email,
      metadata: { reason, failedCount: emailState.failedCount },
    });

    if (emailState.lockedUntil || ipState.lockedUntil) {
      await this.auditService.record({
        actorId: userId,
        action: 'AUTH_LOCKOUT',
        entityType: 'auth',
        entityId: userId ?? email,
        metadata: {
          emailLocked: Boolean(emailState.lockedUntil),
          ipLocked: Boolean(ipState.lockedUntil),
        },
      });
    }
  }

  clearEmailLockout(email: string) {
    return this.securityRepo.clearLoginAttempt(`email:${email}`);
  }
}
