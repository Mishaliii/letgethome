import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { PropertyType, RatePlanType } from '@letgethome/types';

export enum SearchSortOption {
  FEATURED = 'featured',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
  NEAREST = 'nearest',
}

export class SearchStaysDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsEnum(RatePlanType) type?: RatePlanType;
  @IsOptional() @IsDateString() startAt?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(24) hours?: number;
  @IsOptional() @IsString() checkInDate?: string;
  @IsOptional() @IsString() checkOutDate?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(20) guests?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPricePaise?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPricePaise?: number;
  @IsOptional() @IsEnum(PropertyType) propertyType?: PropertyType;
  @IsOptional() @IsString() amenities?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(5) starClass?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) @Max(5) minRating?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10) minBedrooms?: number;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  verifiedOnly?: boolean;

  @IsOptional() @IsString() collection?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(-90) @Max(90) lat?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(-180) @Max(180) lng?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) @Max(500) radiusKm?: number;
  @IsOptional() @IsEnum(SearchSortOption) sort?: SearchSortOption;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
}

export class AutocompleteQueryDto {
  @IsOptional() @IsString() q?: string;
}
