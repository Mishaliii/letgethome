import { Injectable } from '@nestjs/common';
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
    comment: string | null;
  }) {
    return this.prisma.client.review.create({
      data,
      include: { guest: { select: { name: true } } },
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

  listVisibleByProperty(propertyId: string) {
    return this.prisma.client.review.findMany({
      where: { propertyId, isHidden: false },
      orderBy: { createdAt: 'desc' },
      include: { guest: { select: { name: true } } },
    });
  }

  async getAggregateForProperty(propertyId: string) {
    const agg = await this.prisma.client.review.aggregate({
      where: { propertyId, isHidden: false },
      _avg: { rating: true },
      _count: { rating: true },
    });
    const count = agg._count.rating;
    if (count === 0 || agg._avg.rating === null) return undefined;
    return {
      averageRating: Math.round(agg._avg.rating * 10) / 10,
      count,
    };
  }

  findReviewWithOwner(id: string) {
    return this.prisma.client.review.findUnique({
      where: { id },
      include: {
        guest: { select: { name: true } },
        property: { select: { owner: { select: { userId: true } } } },
      },
    });
  }

  setOwnerReply(id: string, ownerReply: string) {
    return this.prisma.client.review.update({
      where: { id },
      data: { ownerReply, ownerRepliedAt: new Date() },
      include: { guest: { select: { name: true } } },
    });
  }

  setHidden(id: string, isHidden: boolean) {
    return this.prisma.client.review.update({
      where: { id },
      data: { isHidden },
      include: { guest: { select: { name: true } } },
    });
  }
}
