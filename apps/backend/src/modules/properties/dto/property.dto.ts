import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PropertyType, RatePlanType } from '@letgethome/types';
import { PropertyHighlightInputDto } from './property-v2.dto.js';

export { SetNearbyPlacesDto, SetPropertyFaqsDto } from './property-v2.dto.js';

export class CreatePropertyDto {
  @IsString() @MaxLength(120) name!: string;
  @IsEnum(PropertyType) type!: PropertyType;
  @IsString() @MaxLength(1200) description!: string;
  @IsString() @MaxLength(240) addressLine!: string;
  @IsUUID() cityId!: string;
  @IsUUID() areaId!: string;
  @IsNumber() lat!: number;
  @IsNumber() lng!: number;
  @IsOptional() @Matches(/^\d{2}:\d{2}$/) checkinTime?: string;
  @IsOptional() @Matches(/^\d{2}:\d{2}$/) checkoutTime?: string;
  @IsOptional() @IsInt() @Min(0) @Max(5) starClass?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(50) bedrooms?: number;
  @IsOptional() @IsInt() @Min(1) @Max(50) bathrooms?: number;
  @IsOptional() @IsInt() @Min(50) @Max(100000) areaSqft?: number;
  @IsOptional() @IsInt() @Min(1900) @Max(2100) yearOpened?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(500) totalRooms?: number | null;
  @IsOptional() @IsString() @MaxLength(2500) about?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(4) @ValidateNested({ each: true }) @Type(() => PropertyHighlightInputDto)
  highlights?: PropertyHighlightInputDto[];
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) @MaxLength(32, { each: true })
  languagesSpoken?: string[];
  @IsOptional() @IsInt() @Min(0) @Max(500000) breakfastPricePaise?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(500000) wifiFeePaise?: number;
  @IsOptional() @IsString() @MaxLength(400) announcements?: string | null;
  @IsOptional() @IsString() @MaxLength(600) houseRules?: string | null;
  @IsOptional() @IsString() @MaxLength(600) policyNotes?: string | null;
  @IsOptional() @IsString() @MaxLength(160) googlePlaceId?: string | null;
}

export class UpdatePropertyDto {
  @IsOptional() @IsString() @MaxLength(120) name?: string;
  @IsOptional() @IsEnum(PropertyType) type?: PropertyType;
  @IsOptional() @IsString() @MaxLength(1200) description?: string;
  @IsOptional() @IsString() @MaxLength(240) addressLine?: string;
  @IsOptional() @IsNumber() lat?: number;
  @IsOptional() @IsNumber() lng?: number;
  @IsOptional() @Matches(/^\d{2}:\d{2}$/) checkinTime?: string;
  @IsOptional() @Matches(/^\d{2}:\d{2}$/) checkoutTime?: string;
  @IsOptional() @IsInt() @Min(0) @Max(5) starClass?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(50) bedrooms?: number;
  @IsOptional() @IsInt() @Min(1) @Max(50) bathrooms?: number;
  @IsOptional() @IsInt() @Min(50) @Max(100000) areaSqft?: number;
  @IsOptional() @IsInt() @Min(1900) @Max(2100) yearOpened?: number | null;
  @IsOptional() @IsInt() @Min(1) @Max(500) totalRooms?: number | null;
  @IsOptional() @IsString() @MaxLength(2500) about?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(4) @ValidateNested({ each: true }) @Type(() => PropertyHighlightInputDto)
  highlights?: PropertyHighlightInputDto[];
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) @MaxLength(32, { each: true })
  languagesSpoken?: string[];
  @IsOptional() @IsInt() @Min(0) @Max(500000) breakfastPricePaise?: number | null;
  @IsOptional() @IsInt() @Min(0) @Max(500000) wifiFeePaise?: number;
  @IsOptional() @IsString() @MaxLength(400) announcements?: string | null;
  @IsOptional() @IsString() @MaxLength(600) houseRules?: string | null;
  @IsOptional() @IsString() @MaxLength(600) policyNotes?: string | null;
  @IsOptional() @IsString() @MaxLength(160) googlePlaceId?: string | null;
}

export class SetAmenitiesDto {
  @IsArray() @IsUUID('4', { each: true }) amenityIds!: string[];
}

export class CreateRoomDto {
  @IsString() @MaxLength(100) name!: string;
  @IsString() @MaxLength(60) roomType!: string;
  @IsInt() @Min(1) @Max(20) maxGuests!: number;
  @IsString() @MaxLength(120) bedSummary!: string;
  @IsString() @MaxLength(120) bathSummary!: string;
  @IsOptional() @IsInt() @Min(5) @Max(2000) sizeSqm?: number | null;
  @IsOptional() @IsArray() @ArrayMaxSize(4) @IsIn(['mountain', 'city', 'lake', 'beach'], { each: true })
  viewTags?: string[];
  @IsOptional() @IsBoolean() hasKitchen?: boolean;
  @IsOptional() @IsBoolean() hasBalcony?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(20) bathroomCount?: number;
}

export class UpdateRoomDto {
  @IsOptional() @IsString() @MaxLength(100) name?: string;
  @IsOptional() @IsString() @MaxLength(60) roomType?: string;
  @IsOptional() @IsInt() @Min(1) @Max(20) maxGuests?: number;
  @IsOptional() @IsString() @MaxLength(120) bedSummary?: string;
  @IsOptional() @IsString() @MaxLength(120) bathSummary?: string;
  @IsOptional() @IsInt() @Min(5) @Max(2000) sizeSqm?: number | null;
  @IsOptional() @IsArray() @ArrayMaxSize(4) @IsIn(['mountain', 'city', 'lake', 'beach'], { each: true })
  viewTags?: string[];
  @IsOptional() @IsBoolean() hasKitchen?: boolean;
  @IsOptional() @IsBoolean() hasBalcony?: boolean;
  @IsOptional() @IsInt() @Min(1) @Max(20) bathroomCount?: number;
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
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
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
