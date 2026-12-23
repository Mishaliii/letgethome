import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class PropertyHighlightInputDto {
  @IsString() @MaxLength(32) iconKey!: string;
  @IsString() @MaxLength(60) title!: string;
  @IsString() @MaxLength(160) text!: string;
}

export class NearbyPlaceInputDto {
  @IsString() @MaxLength(100) name!: string;
  @IsIn(['landmark', 'transport', 'airport', 'hospital']) type!: 'landmark' | 'transport' | 'airport' | 'hospital';
  @Type(() => Number) @IsNumber() @Min(0) @Max(500) distanceKm!: number;
}

export class SetNearbyPlacesDto {
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => NearbyPlaceInputDto)
  places!: NearbyPlaceInputDto[];
}

export class PropertyFaqInputDto {
  @IsString() @MaxLength(200) question!: string;
  @IsString() @MaxLength(600) answer!: string;
}

export class SetPropertyFaqsDto {
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => PropertyFaqInputDto)
  faqs!: PropertyFaqInputDto[];
}
