import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { PropertyType, RatePlanType } from '@letgethome/types';

export class CreatePropertyDto {
  @IsString() name!: string;
  @IsEnum(PropertyType) type!: PropertyType;
  @IsString() description!: string;
  @IsString() addressLine!: string;
  @IsUUID() cityId!: string;
  @IsUUID() areaId!: string;
  @IsNumber() lat!: number;
  @IsNumber() lng!: number;
  @IsOptional() @Matches(/^\d{2}:\d{2}$/) checkinTime?: string;
  @IsOptional() @Matches(/^\d{2}:\d{2}$/) checkoutTime?: string;
}

export class UpdatePropertyDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEnum(PropertyType) type?: PropertyType;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() addressLine?: string;
  @IsOptional() @IsNumber() lat?: number;
  @IsOptional() @IsNumber() lng?: number;
  @IsOptional() @Matches(/^\d{2}:\d{2}$/) checkinTime?: string;
  @IsOptional() @Matches(/^\d{2}:\d{2}$/) checkoutTime?: string;
}

export class SetAmenitiesDto {
  @IsArray() @IsUUID('4', { each: true }) amenityIds!: string[];
}

export class CreateRoomDto {
  @IsString() name!: string;
  @IsString() roomType!: string;
  @IsInt() @Min(1) @Max(20) maxGuests!: number;
  @IsString() bedSummary!: string;
  @IsString() bathSummary!: string;
}

export class UpdateRoomDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() roomType?: string;
  @IsOptional() @IsInt() @Min(1) @Max(20) maxGuests?: number;
  @IsOptional() @IsString() bedSummary?: string;
  @IsOptional() @IsString() bathSummary?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class RatePlanItemDto {
  @IsEnum(RatePlanType) type!: RatePlanType;
  @IsOptional() @IsInt() @Min(1) @Max(24) slotHours?: number;
  @IsOptional() @IsInt() @Min(1) @Max(24) minHours?: number;
  @IsInt() @Min(100) pricePaise!: number;
  @IsArray() @IsInt({ each: true }) activeDays!: number[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class SetRatePlansDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => RatePlanItemDto)
  plans!: RatePlanItemDto[];
}

export class CreateRoomBlockDto {
  @IsDateString() startAt!: string;
  @IsDateString() endAt!: string;
  @IsOptional() @IsString() reason?: string;
}

export class AttachPhotoDto {
  @IsString() storageKey!: string;
  @IsString() url!: string;
  @IsOptional() @IsInt() @Min(0) sortOrder?: number;
  @IsOptional() @IsBoolean() isCover?: boolean;
}

export class SetCoverPhotoDto {
  @IsEnum(['property', 'room']) target!: 'property' | 'room';
}
