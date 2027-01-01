import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AdminTeamRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listAdmins() {
    const admins = await this.prisma.client.user.findMany({
      where: { role: 'ADMIN' },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        isDemo: true,
        mustChangePassword: true,
        emailVerifiedAt: true,
        passwordChangedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });

    const now = new Date();
    const counts = await this.prisma.client.refreshToken.groupBy({
      by: ['userId'],
      where: {
        userId: { in: admins.map((a) => a.id) },
        revokedAt: null,
        expiresAt: { gt: now },
      },
      _count: { _all: true },
    });
    const countMap = new Map(counts.map((c) => [c.userId, c._count._all]));

    return admins.map((a) => ({
      ...a,
      activeSessionCount: countMap.get(a.id) ?? 0,
    }));
  }

  findUserByEmail(email: string) {
    return this.prisma.client.user.findUnique({ where: { email } });
  }

  findUserById(id: string) {
    return this.prisma.client.user.findUnique({
      where: { id },
      include: { ownerProfile: true },
    });
  }

  createAdminUser(input: {
    name: string;
    email: string;
    passwordHash: string;
    referralCode: string;
  }) {
    const now = new Date();
    return this.prisma.client.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash: input.passwordHash,
        mustChangePassword: true,
        passwordChangedAt: now,
        emailVerifiedAt: now,
        role: 'ADMIN',
        isActive: true,
        referralCode: input.referralCode,
      },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        isDemo: true,
        mustChangePassword: true,
        emailVerifiedAt: true,
        passwordChangedAt: true,
        createdAt: true,
      },
    });
  }

  async hasRecentEmailChangeRequest(adminUserId: string, newEmail: string, since: Date): Promise<boolean> {
    const recent = await this.prisma.client.auditLog.findFirst({
      where: {
        actorId: adminUserId,
        action: 'ADMIN_EMAIL_CHANGE_REQUESTED',
        entityId: adminUserId,
        createdAt: { gte: since },
      },
      orderBy: { createdAt: 'desc' },
    });
    const meta = recent?.metadata as Record<string, unknown> | null | undefined;
    return meta?.newEmail === newEmail;
  }

  async completeEmailChange(userId: string, newEmail: string, otpId: string) {
    const now = new Date();
    return this.prisma.client.$transaction(async (tx) => {
      await tx.otpCode.update({ where: { id: otpId }, data: { consumedAt: now } });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
      return tx.user.update({
        where: { id: userId },
        data: { email: newEmail, emailVerifiedAt: now },
        include: { ownerProfile: true },
      });
    });
  }
}
