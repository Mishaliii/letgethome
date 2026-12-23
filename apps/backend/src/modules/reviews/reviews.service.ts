import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { PropertyReviewsResponse, ReviewItem } from '@letgethome/types';
import { ReviewsRepository } from './reviews.repository.js';

export class CreateReviewDto {
  @IsUUID() bookingId!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(5) rating!: number;
  @IsOptional() @IsString() @MaxLength(120) title?: string;
  @IsOptional() @IsIn(['solo', 'couple', 'family', 'group', 'business']) guestType?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) cleanliness?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) location?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) value?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) facilities?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(5) service?: number;
  @IsOptional() @IsString() @MaxLength(1000) comment?: string;
}

export class QueryReviewsDto {
  @IsOptional() @IsIn(['solo', 'couple', 'family', 'group', 'business']) guestType?: string;
  @IsOptional() @IsString() @MaxLength(60) roomType?: string;
  @IsOptional() @IsString() @MaxLength(80) topic?: string;
  @IsOptional() @IsIn(['newest', 'highest', 'lowest']) sort?: 'newest' | 'highest' | 'lowest';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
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
    title: string | null;
    guestType: string | null;
    cleanliness: number | null;
    location: number | null;
    value: number | null;
    facilities: number | null;
    service: number | null;
    comment: string | null;
    ownerReply: string | null;
    ownerRepliedAt: Date | null;
    isHidden: boolean;
    createdAt: Date;
    guest: { name: string };
    booking?: { bookingType?: string; startAt?: Date; endAt?: Date; room?: { roomType: string } };
  }): ReviewItem {
    const guestFirstName = row.guest.name.trim().split(/\s+/)[0] || 'Guest';
    let lengthOfStay: string | null = null;
    if (row.booking?.startAt && row.booking?.endAt) {
      const diffMs = Math.max(0, row.booking.endAt.getTime() - row.booking.startAt.getTime());
      if (row.booking.bookingType === 'HOURLY') {
        const hrs = Math.max(1, Math.round(diffMs / 3_600_000));
        lengthOfStay = `${hrs} ${hrs === 1 ? 'hr' : 'hrs'}`;
      } else {
        const nights = Math.max(1, Math.round(diffMs / 86_400_000));
        lengthOfStay = `${nights} ${nights === 1 ? 'night' : 'nights'}`;
      }
    }

    return {
      id: row.id,
      bookingId: row.bookingId,
      propertyId: row.propertyId,
      guestName: row.guest.name,
      guestFirstName,
      roomType: row.booking?.room?.roomType ?? null,
      lengthOfStay,
      title: row.title,
      guestType: row.guestType,
      rating: row.rating,
      cleanliness: row.cleanliness,
      location: row.location,
      value: row.value,
      facilities: row.facilities,
      service: row.service,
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
      title: dto.title?.trim() || null,
      guestType: dto.guestType ?? null,
      cleanliness: dto.cleanliness ?? null,
      location: dto.location ?? null,
      value: dto.value ?? null,
      facilities: dto.facilities ?? null,
      service: dto.service ?? null,
      comment: dto.comment?.trim() || null,
    });
    return this.toDto(row);
  }

  async listPublicForProperty(slugOrId: string, query?: QueryReviewsDto): Promise<PropertyReviewsResponse> {
    const propertyId = await this.repo.findPropertyIdBySlugOrId(slugOrId);
    if (!propertyId) throw new NotFoundException('Property not found');

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 10;

    const [{ items, total }, reviewSummary] = await Promise.all([
      this.repo.listVisibleByPropertyFiltered(propertyId, {
        guestType: query?.guestType,
        roomType: query?.roomType,
        topic: query?.topic,
        sort: query?.sort,
        page,
        limit,
      }),
      this.repo.getAggregateForProperty(propertyId),
    ]);

    return {
      items: items.map((r) => this.toDto(r)),
      total,
      page,
      limit,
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
