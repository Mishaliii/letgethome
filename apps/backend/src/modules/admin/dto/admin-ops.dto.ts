import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { RatePlanType } from '@letgethome/types';

export class AdminManualBookingDto {
  @IsString() @MinLength(3) @MaxLength(160) guestEmail!: string;
  @IsUUID() roomId!: string;
  @IsUUID() ratePlanId!: string;
  @IsEnum(RatePlanType) type!: RatePlanType;
  @IsOptional() @IsDateString() startAt?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24) hours?: number;
  @IsOptional() @IsString() checkInDate?: string;
  @IsOptional() @IsString() checkOutDate?: string;
}

export class AdminRefundDto {
  @Type(() => Number) @IsInt() @Min(100) amountPaise!: number;
  @IsIn(['ORIGINAL', 'WALLET']) refundTo!: 'ORIGINAL' | 'WALLET';
  @IsString() @MinLength(3) @MaxLength(300) reason!: string;
  @IsOptional() @IsBoolean() cancelBooking?: boolean;
}

export class AdminMarkPayoutPaidDto {
  @IsString() @MinLength(3) @MaxLength(120) referenceNo!: string;
}

export class AdminUserStatusDto {
  @IsBoolean() isActive!: boolean;
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

export class AdminCouponDto {
  @IsString() @MinLength(3) @MaxLength(32) code!: string;
  @IsIn(['PERCENT', 'FLAT_PAISE']) discountType!: 'PERCENT' | 'FLAT_PAISE';
  @Type(() => Number) @IsInt() @Min(1) value!: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxDiscountPaise?: number | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minBookingPaise?: number;
  @IsOptional() @IsEnum(RatePlanType) applicableType?: RatePlanType | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) maxUses?: number | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) perUserLimit?: number;
  @IsDateString() validFrom!: string;
  @IsDateString() validTo!: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class AdminUpdateCouponDto {
  @IsOptional() @IsIn(['PERCENT', 'FLAT_PAISE']) discountType?: 'PERCENT' | 'FLAT_PAISE';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) value?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxDiscountPaise?: number | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minBookingPaise?: number;
  @IsOptional() @IsEnum(RatePlanType) applicableType?: RatePlanType | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) maxUses?: number | null;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) perUserLimit?: number;
  @IsOptional() @IsDateString() validFrom?: string;
  @IsOptional() @IsDateString() validTo?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class AdminBannerDto {
  @IsString() @MinLength(2) @MaxLength(120) title!: string;
  @IsOptional() @IsString() @MaxLength(200) subtitle?: string | null;
  @IsString() @MinLength(2) @MaxLength(200) imageKey!: string;
  @IsString() @MinLength(1) @MaxLength(200) targetUrl!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class AdminSettingsUpdateDto {
  @IsObject() settings!: Record<string, unknown>;
}

export class AdminCityDto {
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsString() @MinLength(2) @MaxLength(80) slug!: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class AdminAreaDto {
  @IsUUID() cityId!: string;
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsString() @MinLength(2) @MaxLength(80) slug!: string;
}

export class AdminAmenityDto {
  @IsString() @MinLength(2) @MaxLength(40) code!: string;
  @IsString() @MinLength(2) @MaxLength(80) label!: string;
  @IsString() @MinLength(1) @MaxLength(40) icon!: string;
  @IsOptional() @IsString() @MaxLength(60) category?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder?: number;
}
