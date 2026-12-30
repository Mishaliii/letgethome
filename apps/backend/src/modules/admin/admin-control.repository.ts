import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  AdminAuditLogsQueryDto,
  AdminPaymentsLedgerQueryDto,
  AdminUsersQueryDto,
} from './dto/admin-control.dto.js';

@Injectable()
export class AdminControlRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUsers(filters: AdminUsersQueryDto) {
    const q = filters.q?.trim();
    return this.prisma.client.user.findMany({
      where: {
        ...(filters.role ? { role: filters.role } : {}),
        ...(filters.isActive !== undefined ? { isActive: filters.isActive === 'true' } : {}),
        ...(q
          ? {
              OR: [
                { email: { contains: q, mode: 'insensitive' } },
                { name: { contains: q, mode: 'insensitive' } },
                { phone: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
        ownerProfile: { select: { id: true, status: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
  }

  async findUserDetail(userId: string) {
    const user = await this.prisma.client.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        emailVerifiedAt: true,
        createdAt: true,
        ownerProfile: { select: { id: true, status: true } },
        wallet: { select: { balancePaise: true } },
        _count: { select: { bookings: true } },
      },
    });
    if (!user) return null;

    const [activeSessionCount, recentBookings] = await Promise.all([
      this.prisma.client.refreshToken.count({
        where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      }),
      this.prisma.client.booking.findMany({
        where: { guestId: userId },
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          referenceCode: true,
          status: true,
          totalAmountPaise: true,
          startAt: true,
          room: { select: { property: { select: { name: true } } } },
        },
      }),
    ]);

    return { user, activeSessionCount, recentBookings };
  }

  countActiveAdmins() {
    return this.prisma.client.user.count({ where: { role: 'ADMIN', isActive: true } });
  }

  async revokeAllUserTokens(userId: string) {
    const res = await this.prisma.client.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return res.count;
  }

  async updateUserRoleAndRevoke(userId: string, role: 'GUEST' | 'OWNER' | 'ADMIN') {
    return this.prisma.client.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id: userId },
        data: { role },
        select: { id: true, email: true, name: true, role: true, isActive: true },
      });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return updated;
    });
  }

  findBookingForStatusChange(bookingId: string) {
    return this.prisma.client.booking.findUnique({
      where: { id: bookingId },
      include: { room: { include: { property: true } } },
    });
  }

  updateBookingStatus(bookingId: string, status: 'CANCELLED' | 'NO_SHOW') {
    return this.prisma.client.booking.update({ where: { id: bookingId }, data: { status } });
  }

  async listPaymentsAndRefunds(filters: AdminPaymentsLedgerQueryDto) {
    const q = filters.q?.trim();
    const kind = filters.kind ?? 'ALL';
    const paymentWhere = {
      ...(filters.status ? { status: filters.status as 'CREATED' | 'CAPTURED' | 'FAILED' } : {}),
      ...(q
        ? {
            OR: [
              { providerOrderId: { contains: q, mode: 'insensitive' as const } },
              { providerPaymentId: { contains: q, mode: 'insensitive' as const } },
              { booking: { referenceCode: { contains: q, mode: 'insensitive' as const } } },
              { booking: { guest: { email: { contains: q, mode: 'insensitive' as const } } } },
            ],
          }
        : {}),
    };
    const refundWhere = {
      ...(filters.status ? { status: filters.status as 'PENDING' | 'PROCESSED' | 'FAILED' } : {}),
      ...(q
        ? {
            OR: [
              { providerRefundId: { contains: q, mode: 'insensitive' as const } },
              { reason: { contains: q, mode: 'insensitive' as const } },
              { booking: { referenceCode: { contains: q, mode: 'insensitive' as const } } },
              { booking: { guest: { email: { contains: q, mode: 'insensitive' as const } } } },
            ],
          }
        : {}),
    };

    const [payments, refunds] = await Promise.all([
      kind === 'REFUND'
        ? Promise.resolve([])
        : this.prisma.client.payment.findMany({
            where: paymentWhere,
            take: 100,
            orderBy: { createdAt: 'desc' },
            include: {
              booking: {
                select: {
                  referenceCode: true,
                  guest: { select: { email: true } },
                  room: { select: { property: { select: { name: true } } } },
                },
              },
            },
          }),
      kind === 'PAYMENT'
        ? Promise.resolve([])
        : this.prisma.client.refund.findMany({
            where: refundWhere,
            take: 100,
            orderBy: { createdAt: 'desc' },
            include: {
              payment: { select: { provider: true } },
              booking: {
                select: {
                  referenceCode: true,
                  guest: { select: { email: true } },
                  room: { select: { property: { select: { name: true } } } },
                },
              },
            },
          }),
    ]);

    return { payments, refunds };
  }

  findAuditLogs(filters: AdminAuditLogsQueryDto) {
    const q = filters.q?.trim();
    const fromDate = filters.from ? new Date(filters.from) : undefined;
    const toDate = filters.to ? new Date(filters.to) : undefined;
    return this.prisma.client.auditLog.findMany({
      where: {
        ...(filters.action ? { action: { contains: filters.action.trim(), mode: 'insensitive' } } : {}),
        ...(filters.entityType ? { entityType: { equals: filters.entityType.trim(), mode: 'insensitive' } } : {}),
        ...(fromDate || toDate
          ? {
              createdAt: {
                ...(fromDate ? { gte: fromDate } : {}),
                ...(toDate ? { lte: toDate } : {}),
              },
            }
          : {}),
        ...(q
          ? {
              OR: [
                { action: { contains: q, mode: 'insensitive' } },
                { entityType: { contains: q, mode: 'insensitive' } },
                { entityId: { contains: q, mode: 'insensitive' } },
                { actor: { email: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: { actor: { select: { email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 150,
    });
  }

  listFeaturedCandidates() {
    return this.prisma.client.property.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        referenceCode: true,
        name: true,
        verified: true,
        featuredOrder: true,
        city: { select: { name: true } },
        area: { select: { name: true } },
      },
      orderBy: [{ featuredOrder: { sort: 'asc', nulls: 'last' } }, { verified: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async setFeaturedOrder(items: Array<{ propertyId: string; featuredOrder?: number | null }>) {
    return this.prisma.client.$transaction(async (tx) => {
      for (const item of items) {
        await tx.property.update({
          where: { id: item.propertyId },
          data: { featuredOrder: item.featuredOrder ?? null },
        });
      }
      return tx.property.findMany({
        where: { status: 'ACTIVE' },
        select: {
          id: true,
          referenceCode: true,
          name: true,
          verified: true,
          featuredOrder: true,
          city: { select: { name: true } },
          area: { select: { name: true } },
        },
        orderBy: [{ featuredOrder: { sort: 'asc', nulls: 'last' } }, { verified: 'desc' }, { createdAt: 'desc' }],
      });
    });
  }
}
