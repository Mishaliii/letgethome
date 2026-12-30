import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { BookingStatus, UserRole } from '@letgethome/types';

export class AdminUsersQueryDto {
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsIn(['true', 'false']) isActive?: 'true' | 'false';
}

export class AdminRevokeSessionsDto {
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

export class AdminUserRoleDto {
  @IsEnum(UserRole) role!: UserRole;
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

export class AdminBookingsQueryDto {
  @IsOptional() @IsEnum(BookingStatus) status?: BookingStatus;
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}

export class AdminCancelBookingDto {
  @IsString() @MinLength(3) @MaxLength(500) reason!: string;
}

export class AdminNoShowDto {
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class AdminAuditLogsQueryDto {
  @IsOptional() @IsString() @MaxLength(80) action?: string;
  @IsOptional() @IsString() @MaxLength(80) entityType?: string;
  @IsOptional() @IsString() @MaxLength(120) q?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}

export class AdminPaymentsLedgerQueryDto {
  @IsOptional() @IsIn(['ALL', 'PAYMENT', 'REFUND']) kind?: 'ALL' | 'PAYMENT' | 'REFUND';
  @IsOptional() @IsString() @MaxLength(40) status?: string;
  @IsOptional() @IsString() @MaxLength(120) q?: string;
}

export class FeaturedOrderItemDto {
  @IsUUID() propertyId!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) featuredOrder?: number | null;
}

export class AdminFeaturedOrderDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FeaturedOrderItemDto)
  items!: FeaturedOrderItemDto[];
}
