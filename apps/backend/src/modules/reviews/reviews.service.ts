import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import type { PropertyReviewsResponse, ReviewItem } from '@letgethome/types';
import { ReviewsRepository } from './reviews.repository.js';

export class CreateReviewDto {
  @IsUUID() bookingId!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(5) rating!: number;
  @IsOptional() @IsString() @MaxLength(1000) comment?: string;
}

export class OwnerReplyReviewDto {
  @IsString() @MinLength(2) @MaxLength(1000) reply!: string;
}

export class AdminReviewVisibilityDto {
  @IsBoolean() isHidden!: boolean;
}

@Injectable()
export class ReviewsService {
  constructor(private readonly repo: ReviewsRepository) {}

  private toDto(row: {
    id: string;
    bookingId: string;
    propertyId: string;
    rating: number;
    comment: string | null;
    ownerReply: string | null;
    ownerRepliedAt: Date | null;
    isHidden: boolean;
    createdAt: Date;
    guest: { name: string };
  }): ReviewItem {
    return {
      id: row.id,
      bookingId: row.bookingId,
      propertyId: row.propertyId,
      guestName: row.guest.name,
      rating: row.rating,
      comment: row.comment,
      ownerReply: row.ownerReply,
      ownerRepliedAt: row.ownerRepliedAt ? row.ownerRepliedAt.toISOString() : null,
      isHidden: row.isHidden,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async create(guestId: string, dto: CreateReviewDto): Promise<ReviewItem> {
    const booking = await this.repo.findBookingForReview(dto.bookingId);
    if (!booking) throw new NotFoundException('Booking not found');
    if (booking.guestId !== guestId) {
      throw new ForbiddenException('You can only review your own completed booking');
    }
    if (booking.status !== 'COMPLETED') {
      throw new BadRequestException('Only COMPLETED bookings can be reviewed');
    }
    if (booking.review) {
      throw new ConflictException('You have already reviewed this booking');
    }

    const row = await this.repo.createReview({
      bookingId: booking.id,
      propertyId: booking.room.propertyId,
      guestId,
      rating: dto.rating,
      comment: dto.comment?.trim() || null,
    });
    return this.toDto(row);
  }

  async listPublicForProperty(slugOrId: string): Promise<PropertyReviewsResponse> {
    const propertyId = await this.repo.findPropertyIdBySlugOrId(slugOrId);
    if (!propertyId) throw new NotFoundException('Property not found');

    const [rows, reviewSummary] = await Promise.all([
      this.repo.listVisibleByProperty(propertyId),
      this.repo.getAggregateForProperty(propertyId),
    ]);

    return {
      items: rows.map((r) => this.toDto(r)),
      ...(reviewSummary ? { reviewSummary } : {}),
    };
  }

  async ownerReply(ownerUserId: string, reviewId: string, dto: OwnerReplyReviewDto): Promise<ReviewItem> {
    const review = await this.repo.findReviewWithOwner(reviewId);
    if (!review) throw new NotFoundException('Review not found');
    if (review.property.owner.userId !== ownerUserId) {
      throw new ForbiddenException('You do not own the property for this review');
    }
    const updated = await this.repo.setOwnerReply(reviewId, dto.reply.trim());
    return this.toDto(updated);
  }

  async adminSetVisibility(reviewId: string, isHidden: boolean): Promise<ReviewItem> {
    const review = await this.repo.findReviewWithOwner(reviewId);
    if (!review) throw new NotFoundException('Review not found');
    const updated = await this.repo.setHidden(reviewId, isHidden);
    return this.toDto(updated);
  }
}
