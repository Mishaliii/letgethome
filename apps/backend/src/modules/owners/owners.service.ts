import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import type {
  BookingStatus,
  DocumentStatus,
  LedgerEntryType,
  OwnerBookingItem,
  OwnerDocumentItem,
  OwnerLedgerResponse,
  OwnerProfileDetailResponse,
  OwnerReviewItem,
  OwnerStatus,
  PayoutStatus,
  RatePlanType,
} from '@letgethome/types';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

export class UpdateOwnerProfileDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) businessName?: string;
  @IsOptional() @IsObject() bankAccountJson?: Record<string, string>;
}

export class CreateOwnerDocumentDto {
  @IsOptional() @IsUUID() propertyId?: string;
  @IsString() @MinLength(2) @MaxLength(60) docType!: string;
  @IsString()
  @MinLength(7)
  @MaxLength(300)
  @Matches(/^docs\/[a-zA-Z0-9._-]+$/, { message: 'storageKey must reference a file in docs/' })
  storageKey!: string;
}

@Injectable()
export class OwnersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async requireOwnerProfile(userId: string) {
    const owner = await this.prisma.client.ownerProfile.findUnique({
      where: { userId },
      include: { user: true },
    });
    if (!owner) throw new NotFoundException('Owner profile not found');
    return owner;
  }

  async getProfile(userId: string): Promise<OwnerProfileDetailResponse> {
    const owner = await this.requireOwnerProfile(userId);
    return {
      id: owner.id,
      userId: owner.userId,
      name: owner.user.name,
      email: owner.user.email,
      phone: owner.user.phone,
      businessName: owner.businessName,
      status: owner.status as OwnerStatus,
      rejectionReason: owner.rejectionReason,
      bankAccountJson: (owner.bankAccountJson as Record<string, string> | null) ?? null,
      approvedAt: owner.approvedAt ? owner.approvedAt.toISOString() : null,
    };
  }

  async updateProfile(userId: string, dto: UpdateOwnerProfileDto): Promise<OwnerProfileDetailResponse> {
    const owner = await this.requireOwnerProfile(userId);
    if (
      dto.name === undefined &&
      dto.phone === undefined &&
      dto.businessName === undefined &&
      dto.bankAccountJson === undefined
    ) {
      throw new BadRequestException('Provide at least one profile field to update');
    }

    try {
      await this.prisma.client.$transaction(async (tx) => {
        if (dto.name !== undefined || dto.phone !== undefined) {
          await tx.user.update({
            where: { id: userId },
            data: {
              ...(dto.name !== undefined ? { name: sanitizePlainText(dto.name).slice(0, 80) } : {}),
              ...(dto.phone !== undefined ? { phone: sanitizePlainText(dto.phone).slice(0, 20) || null } : {}),
            },
          });
        }
        if (dto.businessName !== undefined || dto.bankAccountJson !== undefined) {
          await tx.ownerProfile.update({
            where: { id: owner.id },
            data: {
              ...(dto.businessName !== undefined
                ? { businessName: sanitizePlainText(dto.businessName).slice(0, 120) }
                : {}),
              ...(dto.bankAccountJson !== undefined ? { bankAccountJson: dto.bankAccountJson } : {}),
            },
          });
        }
      });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        throw new ConflictException('Phone number is already linked to another account');
      }
      throw err;
    }

    await this.audit.record({ actorId: userId, action: 'OWNER_PROFILE_UPDATED', entityType: 'OwnerProfile', entityId: owner.id });
    return this.getProfile(userId);
  }

  async listDocuments(userId: string): Promise<OwnerDocumentItem[]> {
    const owner = await this.requireOwnerProfile(userId);
    const docs = await this.prisma.client.document.findMany({
      where: { ownerId: owner.id },
      include: { property: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return docs.map((d) => ({
      id: d.id,
      ownerId: d.ownerId,
      propertyId: d.propertyId,
      propertyName: d.property?.name ?? null,
      docType: d.docType,
      storageKey: d.storageKey,
      url: `/api/v1/files/local/${d.storageKey}`,
      status: d.status as DocumentStatus,
      createdAt: d.createdAt.toISOString(),
    }));
  }

  async createDocument(userId: string, dto: CreateOwnerDocumentDto): Promise<OwnerDocumentItem> {
    const owner = await this.requireOwnerProfile(userId);
    if (dto.propertyId) {
      const prop = await this.prisma.client.property.findUnique({ where: { id: dto.propertyId } });
      if (!prop || prop.ownerId !== owner.id) {
        throw new ForbiddenException('Property does not belong to you');
      }
    }
    const created = await this.prisma.client.document.create({
      data: {
        ownerId: owner.id,
        propertyId: dto.propertyId ?? null,
        docType: sanitizePlainText(dto.docType).slice(0, 60),
        storageKey: dto.storageKey.trim(),
      },
      include: { property: { select: { name: true } } },
    });
    await this.audit.record({ actorId: userId, action: 'OWNER_DOCUMENT_ADDED', entityType: 'Document', entityId: created.id });
    return {
      id: created.id,
      ownerId: created.ownerId,
      propertyId: created.propertyId,
      propertyName: created.property?.name ?? null,
      docType: created.docType,
      storageKey: created.storageKey,
      url: `/api/v1/files/local/${created.storageKey}`,
      status: created.status as DocumentStatus,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async listBookings(userId: string): Promise<OwnerBookingItem[]> {
    const owner = await this.requireOwnerProfile(userId);
    const rows = await this.prisma.client.booking.findMany({
      where: { room: { property: { ownerId: owner.id } } },
      include: {
        guest: { select: { name: true, email: true } },
        room: { include: { property: { select: { id: true, name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((b) => ({
      id: b.id,
      referenceCode: b.referenceCode,
      status: b.status as BookingStatus,
      bookingType: b.bookingType as RatePlanType,
      startAt: b.startAt.toISOString(),
      endAt: b.endAt.toISOString(),
      totalAmountPaise: b.totalAmountPaise,
      commissionPaise: b.commissionPaise,
      guestName: b.guest.name,
      guestEmail: b.guest.email,
      propertyId: b.room.property.id,
      propertyName: b.room.property.name,
      roomName: b.room.name,
    }));
  }

  async getLedger(userId: string): Promise<OwnerLedgerResponse> {
    const owner = await this.requireOwnerProfile(userId);
    const [entries, payouts] = await Promise.all([
      this.prisma.client.ledgerEntry.findMany({
        where: { ownerId: owner.id },
        include: { booking: { select: { referenceCode: true } } },
        orderBy: { createdAt: 'desc' },
        take: 200,
      }),
      this.prisma.client.payout.findMany({
        where: { ownerId: owner.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);

    const mappedEntries = entries.map((e) => ({
      id: e.id,
      bookingId: e.bookingId,
      bookingRef: e.booking?.referenceCode ?? null,
      payoutId: e.payoutId,
      entryType: e.entryType as LedgerEntryType,
      amountPaise: Number(e.amountPaise),
      description: e.description,
      createdAt: e.createdAt.toISOString(),
    }));
    const netBalancePaise = mappedEntries.reduce((sum, e) => sum + e.amountPaise, 0);

    return {
      netBalancePaise,
      entries: mappedEntries,
      payouts: payouts.map((p) => ({
        id: p.id,
        totalPaise: Number(p.totalPaise),
        status: p.status as PayoutStatus,
        referenceNo: p.referenceNo,
        paidAt: p.paidAt ? p.paidAt.toISOString() : null,
        createdAt: p.createdAt.toISOString(),
      })),
    };
  }

  async listReviews(userId: string): Promise<OwnerReviewItem[]> {
    const owner = await this.requireOwnerProfile(userId);
    const rows = await this.prisma.client.review.findMany({
      where: { property: { ownerId: owner.id } },
      include: {
        guest: { select: { name: true } },
        property: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map((r) => ({
      id: r.id,
      bookingId: r.bookingId,
      propertyId: r.propertyId,
      propertyName: r.property.name,
      guestName: r.guest.name,
      rating: r.rating,
      comment: r.comment,
      ownerReply: r.ownerReply,
      ownerRepliedAt: r.ownerRepliedAt ? r.ownerRepliedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}

export { Type };
