import { ConflictException, Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import type { UserRole } from '@letgethome/types';
import { PrismaService } from '../../prisma/prisma.service.js';
import { buildCrossRoleSignupMessage } from './auth-role-message.util.js';

@Injectable()
export class AuthSecurityRepository {
  constructor(private readonly prisma: PrismaService) {}

  upsertPendingSignup(input: {
    email: string;
    name: string;
    phone?: string;
    passwordHash: string;
    role: UserRole.GUEST | UserRole.OWNER;
    businessName?: string;
    referralCode?: string;
    expiresAt: Date;
  }) {
    return this.prisma.client.pendingSignup.upsert({
      where: { email: input.email },
      update: {
        name: input.name,
        phone: input.phone ?? null,
        passwordHash: input.passwordHash,
        role: input.role,
        businessName: input.businessName ?? null,
        referralCode: input.referralCode ?? null,
        expiresAt: input.expiresAt,
      },
      create: {
        email: input.email,
        name: input.name,
        phone: input.phone ?? null,
        passwordHash: input.passwordHash,
        role: input.role,
        businessName: input.businessName ?? null,
        referralCode: input.referralCode ?? null,
        expiresAt: input.expiresAt,
      },
    });
  }

  async completePendingSignupVerification(
    email: string,
    otpId: string,
    requestedRole?: UserRole.GUEST | UserRole.OWNER,
  ) {
    try {
      return await this.prisma.client.$transaction(async (tx) => {
        const pending = await tx.pendingSignup.findUnique({ where: { email } });
        const existing = await tx.user.findUnique({
          where: { email },
          include: { ownerProfile: true },
        });
        if (existing) {
          const checkRole = requestedRole ?? pending?.role;
          if (checkRole && existing.role !== checkRole) {
            throw new ConflictException(buildCrossRoleSignupMessage(existing.role, checkRole));
          }
          await tx.otpCode.updateMany({
            where: { email, purpose: 'SIGNUP', consumedAt: null },
            data: { consumedAt: new Date() },
          });
          await tx.otpCode.update({ where: { id: otpId }, data: { consumedAt: new Date() } }).catch(() => null);
          if (pending) await tx.pendingSignup.delete({ where: { email } });
          return { user: existing, referralCode: null as string | null, created: false };
        }
        if (pending && requestedRole && pending.role !== requestedRole) {
          throw new ConflictException(buildCrossRoleSignupMessage(pending.role, requestedRole));
        }

        await tx.otpCode.updateMany({
          where: { email, purpose: 'SIGNUP', consumedAt: null },
          data: { consumedAt: new Date() },
        });
        await tx.otpCode.update({ where: { id: otpId }, data: { consumedAt: new Date() } }).catch(() => null);
        if (!pending || pending.expiresAt.getTime() <= Date.now()) {
          return null;
        }

        const referralCode = `LGH${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const now = new Date();
        const user = await tx.user.create({
          data: {
            email,
            name: pending.name,
            ...(pending.phone ? { phone: pending.phone } : {}),
            passwordHash: pending.passwordHash,
            passwordChangedAt: now,
            emailVerifiedAt: now,
            role: pending.role,
            referralCode,
            ...(pending.role === 'OWNER'
              ? {
                  ownerProfile: {
                    create: {
                      businessName: pending.businessName?.trim() || `${pending.name}'s Stays`,
                      status: 'PENDING',
                    },
                  },
                }
              : {}),
          },
          include: { ownerProfile: true },
        });

        await tx.pendingSignup.delete({ where: { email } });
        return { user, referralCode: pending.referralCode, created: true };
      });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw new ConflictException('Phone number is already linked to another account');
      }
      throw err;
    }
  }

  findLoginAttempt(scopeKey: string) {
    return this.prisma.client.loginAttempt.findUnique({ where: { scopeKey } });
  }

  async recordFailedLoginAttempt(
    scopeKey: string,
    threshold: number,
    windowMs: number,
    lockoutMs: number,
  ) {
    const now = new Date();
    return this.prisma.client.$transaction(async (tx) => {
      const existing = await tx.loginAttempt.findUnique({ where: { scopeKey } });
      if (existing?.lockedUntil && existing.lockedUntil.getTime() > now.getTime()) {
        return existing;
      }

      const expiredWindow =
        !existing ||
        now.getTime() - existing.windowStart.getTime() > windowMs ||
        Boolean(existing.lockedUntil && existing.lockedUntil.getTime() <= now.getTime());

      const nextCount = expiredWindow ? 1 : existing.failedCount + 1;
      const lockedUntil = nextCount >= threshold ? new Date(now.getTime() + lockoutMs) : null;

      return tx.loginAttempt.upsert({
        where: { scopeKey },
        update: {
          failedCount: nextCount,
          windowStart: expiredWindow ? now : existing.windowStart,
          lockedUntil,
        },
        create: {
          scopeKey,
          failedCount: nextCount,
          windowStart: now,
          lockedUntil,
        },
      });
    });
  }

  clearLoginAttempt(scopeKey: string) {
    return this.prisma.client.loginAttempt.delete({ where: { scopeKey } }).catch(() => null);
  }
}
