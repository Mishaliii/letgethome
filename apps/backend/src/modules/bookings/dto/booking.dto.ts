import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { RatePlanType } from '@letgethome/types';

export class QuoteRequestBodyDto {
  @IsUUID() roomId!: string;
  @IsUUID() ratePlanId!: string;
  @IsEnum(RatePlanType) type!: RatePlanType;
  @IsOptional() @IsDateString() startAt?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24) hours?: number;
  @IsOptional() @IsString() @MaxLength(20) checkInDate?: string;
  @IsOptional() @IsString() @MaxLength(20) checkOutDate?: string;
  @IsOptional() @IsString() @MaxLength(40) couponCode?: string;
  @IsOptional() @IsBoolean() useWallet?: boolean;
}

export class CaptureGuestIdDto {
  @IsString() @MinLength(2) @MaxLength(40) guestIdType!: string;
  @IsString() @MinLength(4) @MaxLength(60) guestIdNumber!: string;
}

export class CancelBookingBodyDto {
  @IsOptional()
  @IsEnum(['ORIGINAL', 'WALLET'])
  refundTo?: 'ORIGINAL' | 'WALLET';
}
