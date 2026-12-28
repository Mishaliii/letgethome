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
import type { AdminReviewItem, PropertyReviewsResponse, ReviewItem } from '@letgethome/types';
import { DbRateLimitService } from '../../common/db-rate-limit.service.js';
import { sanitizePlainText } from '../../common/plain-text.util.js';
import { AuditService } from '../audit/audit.service.js';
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
  @IsOptional() @IsString() @MaxLength(500) comment?: string;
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
  @IsString() @MinLength(2) @MaxLength(500) reply!: string;
}

export class AdminReviewVisibilityDto {
  @IsBoolean() isHidden!: boolean;
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

@Injectable()
export class ReviewsService {
  constructor(
    private readonly repo: ReviewsRepository,
    private readonly audit: AuditService,
    private readonly rateLimit: DbRateLimitService,
  ) {}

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
    hiddenReason: string | null;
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
      hiddenReason: row.hiddenReason,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async create(guestId: string, dto: CreateReviewDto, requestIp = 'unknown'): Promise<ReviewItem> {
    await this.rateLimit.consume(
      'reviews_user',
      guestId,
      5,
      3600,
      'Too many review submissions; please try again later',
    );
    await this.rateLimit.consume(
      'reviews_ip',
      requestIp,
      15,
      3600,
      'Too many review submissions from this IP',
    );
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

    const cleanComment = dto.comment ? sanitizePlainText(dto.comment).slice(0, 500) : null;
    const cleanTitle = dto.title ? sanitizePlainText(dto.title).slice(0, 120) : null;

    const row = await this.repo.createReview({
      bookingId: booking.id,
      propertyId: booking.room.propertyId,
      guestId,
      rating: dto.rating,
      title: cleanTitle || null,
      guestType: dto.guestType ?? null,
      cleanliness: dto.cleanliness ?? null,
      location: dto.location ?? null,
      value: dto.value ?? null,
      facilities: dto.facilities ?? null,
      service: dto.service ?? null,
      comment: cleanComment || null,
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
    if (review.ownerReply) {
      throw new ConflictException('Owner reply has already been posted for this review');
    }
    const cleanReply = sanitizePlainText(dto.reply).slice(0, 500);
    if (cleanReply.length < 2) {
      throw new BadRequestException('Reply must be at least 2 characters');
    }
    const updated = await this.repo.setOwnerReply(reviewId, cleanReply);
    return this.toDto(updated);
  }

  async listForAdmin(): Promise<AdminReviewItem[]> {
    const rows = await this.repo.listAllForAdmin();
    return rows.map((row) => ({
      ...this.toDto(row),
      propertyName: row.property.name,
      propertyRef: row.property.referenceCode,
    }));
  }

  async adminSetVisibility(
    adminUserId: string,
    reviewId: string,
    isHidden: boolean,
    reason?: string,
  ): Promise<ReviewItem> {
    const review = await this.repo.findReviewWithOwner(reviewId);
    if (!review) throw new NotFoundException('Review not found');

    const cleanReason = reason ? sanitizePlainText(reason).slice(0, 300) : null;
    if (isHidden && (!cleanReason || cleanReason.length < 3)) {
      throw new BadRequestException('A moderation reason (at least 3 characters) is required when hiding a review');
    }

    const updated = await this.repo.setHidden(reviewId, isHidden, isHidden ? cleanReason : null);
    const hasActor = await this.repo.userExists(adminUserId);
    await this.audit.record({
      actorId: hasActor ? adminUserId : undefined,
      action: isHidden ? 'REVIEW_HIDDEN' : 'REVIEW_UNHIDDEN',
      entityType: 'review',
      entityId: reviewId,
      metadata: {
        propertyId: review.propertyId,
        reason: isHidden ? cleanReason : null,
      },
    });
    return this.toDto(updated);
  }
}
