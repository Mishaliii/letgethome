import { ConflictException, Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import type { UserRole } from '@letgethome/types';
import { OtpPurpose } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  buildCrossRoleSignupMessage,
  buildWrongPortalLoginMessage,
} from './auth-role-message.util.js';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  countRecentOtpsByEmail(email: string, since: Date): Promise<number> {
    return this.prisma.client.otpCode.count({
      where: { email, createdAt: { gte: since } },
    });
  }

  countRecentOtpsByIp(requestIp: string, since: Date): Promise<number> {
    return this.prisma.client.otpCode.count({
      where: { requestIp, createdAt: { gte: since } },
    });
  }

  findLatestOtpByEmail(email: string) {
    return this.prisma.client.otpCode.findFirst({
      where: { email },
      orderBy: { createdAt: 'desc' },
    });
  }

  createOtp(
    email: string,
    codeHash: string,
    requestIp: string,
    expiresAt: Date,
    purpose: OtpPurpose = OtpPurpose.LOGIN,
    clientRequestId?: string,
  ) {
    return this.prisma.client.otpCode.create({
      data: {
        email,
        codeHash,
        requestIp,
        expiresAt,
        purpose,
        ...(clientRequestId ? { clientRequestId } : {}),
      },
    });
  }

  findOtpByClientRequestId(email: string, purpose: OtpPurpose, clientRequestId: string) {
    return this.prisma.client.otpCode.findUnique({
      where: {
        email_purpose_clientRequestId: { email, purpose, clientRequestId },
      },
    });
  }

  deleteOtpById(id: string) {
    return this.prisma.client.otpCode.delete({ where: { id } }).catch(() => null);
  }

  findRecentActiveOtps(
    email: string,
    purposes: OtpPurpose[] = [OtpPurpose.LOGIN, OtpPurpose.SIGNUP],
    limit = 3,
    since = new Date(Date.now() - 10 * 60_000),
  ) {
    return this.prisma.client.otpCode.findMany({
      where: {
        email,
        consumedAt: null,
        purpose: { in: purposes },
        expiresAt: { gt: new Date() },
        createdAt: { gte: since },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  incrementOtpAttempts(id: string) {
    return this.prisma.client.otpCode.update({
      where: { id },
      data: { attempts: { increment: 1 } },
    });
  }

  consumeOtp(id: string, email?: string, purposes?: OtpPurpose[]) {
    const now = new Date();
    if (email && purposes && purposes.length > 0) {
      return this.prisma.client.otpCode.updateMany({
        where: {
          email,
          consumedAt: null,
          purpose: { in: purposes },
        },
        data: { consumedAt: now },
      });
    }
    return this.prisma.client.otpCode.update({
      where: { id },
      data: { consumedAt: now },
    });
  }

  findUserByEmail(email: string) {
    return this.prisma.client.user.findUnique({
      where: { email },
      include: { ownerProfile: true },
    });
  }

  findUserByPhone(phone: string) {
    return this.prisma.client.user.findUnique({
      where: { phone },
      select: { id: true, email: true },
    });
  }

  async upsertUserForLogin(
    email: string,
    requestedRole?: UserRole.GUEST | UserRole.OWNER,
    name?: string,
    businessName?: string,
  ) {
    const existing = await this.prisma.client.user.findUnique({
      where: { email },
      include: { ownerProfile: true },
    });
    const now = new Date();

    if (existing) {
      if (requestedRole && existing.role !== requestedRole) {
        throw new ConflictException(buildCrossRoleSignupMessage(existing.role, requestedRole));
      }
      if (!existing.emailVerifiedAt) {
        return this.prisma.client.user.update({
          where: { id: existing.id },
          data: { emailVerifiedAt: now },
          include: { ownerProfile: true },
        });
      }
      return existing;
    }

    const role = requestedRole === 'OWNER' ? 'OWNER' : 'GUEST';
    const displayName = name?.trim() || email.split('@')[0];
    const referralCode = `LGH${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    return this.prisma.client.user.create({
      data: {
        email,
        name: displayName,
        role,
        emailVerifiedAt: now,
        referralCode,
        ...(role === 'OWNER'
          ? {
              ownerProfile: {
                create: {
                  businessName: businessName?.trim() || `${displayName}'s Stays`,
                  status: 'PENDING',
                },
              },
            }
          : {}),
      },
      include: { ownerProfile: true },
    });
  }

  findUserProfileById(id: string) {
    return this.prisma.client.user.findUnique({
      where: { id },
      include: { ownerProfile: true },
    });
  }

  updateUserProfile(id: string, data: { name?: string; phone?: string | null }) {
    return this.prisma.client.user.update({
      where: { id },
      data,
      include: { ownerProfile: true },
    });
  }

  async updateUserPasswordAndRevokeTokens(userId: string, passwordHash: string) {
    const now = new Date();
    return this.prisma.client.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash,
          passwordChangedAt: now,
          mustChangePassword: false,
          emailVerifiedAt: now,
        },
        include: { ownerProfile: true },
      });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return user;
    });
  }

  createRefreshToken(userId: string, tokenHash: string, expiresAt: Date) {
    return this.prisma.client.refreshToken.create({
      data: { userId, tokenHash, expiresAt },
    });
  }

  findRefreshTokenByHash(tokenHash: string) {
    return this.prisma.client.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { ownerProfile: true } } },
    });
  }

  async rotateRefreshToken(oldId: string, userId: string, newTokenHash: string, expiresAt: Date) {
    return this.prisma.client.$transaction(async (tx) => {
      const created = await tx.refreshToken.create({
        data: { userId, tokenHash: newTokenHash, expiresAt },
      });
      await tx.refreshToken.update({
        where: { id: oldId },
        data: { revokedAt: new Date(), replacedById: created.id },
      });
      return created;
    });
  }

  revokeRefreshToken(id: string) {
    return this.prisma.client.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
  }

  revokeAllUserRefreshTokens(userId: string) {
    return this.prisma.client.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
