import { Injectable } from '@nestjs/common';
import { buildReviewSummary } from '../properties/property-summary.mapper.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class ReviewsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findBookingForReview(bookingId: string) {
    return this.prisma.client.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        guestId: true,
        status: true,
        room: { select: { propertyId: true } },
        review: { select: { id: true } },
      },
    });
  }

  createReview(data: {
    bookingId: string;
    propertyId: string;
    guestId: string;
    rating: number;
    title?: string | null;
    guestType?: string | null;
    cleanliness?: number | null;
    location?: number | null;
    value?: number | null;
    facilities?: number | null;
    service?: number | null;
    comment: string | null;
  }) {
    return this.prisma.client.review.create({
      data,
      include: {
        guest: { select: { name: true } },
        booking: { select: { room: { select: { roomType: true } } } },
      },
    });
  }

  async findPropertyIdBySlugOrId(slugOrId: string): Promise<string | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);
    const prop = await this.prisma.client.property.findFirst({
      where: isUuid ? { id: slugOrId } : { referenceCode: { equals: slugOrId, mode: 'insensitive' } },
      select: { id: true },
    });
    return prop?.id ?? null;
  }

  async listVisibleByPropertyFiltered(
    propertyId: string,
    opts: { guestType?: string; roomType?: string; topic?: string; sort?: string; page: number; limit: number },
  ) {
    const topic = opts.topic?.trim();
    const where = {
      propertyId,
      isHidden: false,
      ...(opts.guestType ? { guestType: opts.guestType } : {}),
      ...(opts.roomType ? { booking: { room: { roomType: { equals: opts.roomType, mode: 'insensitive' as const } } } } : {}),
      ...(topic
        ? {
            OR: [
              { title: { contains: topic, mode: 'insensitive' as const } },
              { comment: { contains: topic, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const orderBy =
      opts.sort === 'highest'
        ? [{ rating: 'desc' as const }, { createdAt: 'desc' as const }]
        : opts.sort === 'lowest'
          ? [{ rating: 'asc' as const }, { createdAt: 'desc' as const }]
          : [{ createdAt: 'desc' as const }];

    const [items, total] = await Promise.all([
      this.prisma.client.review.findMany({
        where,
        orderBy,
        skip: (opts.page - 1) * opts.limit,
        take: opts.limit,
        include: {
          guest: { select: { name: true } },
          booking: { select: { room: { select: { roomType: true } } } },
        },
      }),
      this.prisma.client.review.count({ where }),
    ]);
    return { items, total };
  }

  async getAggregateForProperty(propertyId: string) {
    const rows = await this.prisma.client.review.findMany({
      where: { propertyId, isHidden: false },
      select: { rating: true, cleanliness: true, location: true, value: true, facilities: true, service: true },
    });
    return buildReviewSummary(rows, true);
  }

  findReviewWithOwner(id: string) {
    return this.prisma.client.review.findUnique({
      where: { id },
      include: {
        guest: { select: { name: true } },
        booking: { select: { room: { select: { roomType: true } } } },
        property: { select: { owner: { select: { userId: true } } } },
      },
    });
  }

  setOwnerReply(id: string, ownerReply: string) {
    return this.prisma.client.review.update({
      where: { id },
      data: { ownerReply, ownerRepliedAt: new Date() },
      include: {
        guest: { select: { name: true } },
        booking: { select: { room: { select: { roomType: true } } } },
      },
    });
  }

  setHidden(id: string, isHidden: boolean) {
    return this.prisma.client.review.update({
      where: { id },
      data: { isHidden },
      include: {
        guest: { select: { name: true } },
        booking: { select: { room: { select: { roomType: true } } } },
      },
    });
  }
}
