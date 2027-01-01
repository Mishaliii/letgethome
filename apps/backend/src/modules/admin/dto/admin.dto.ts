import { IsArray, IsBoolean, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export class RejectReasonDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class OptionalReasonDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class RequestDocumentsDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  documentTypes?: string[];
}

export class VerifyPropertyDto {
  @IsBoolean()
  verified!: boolean;
}

export class VerifyDocumentDto {
  @IsEnum(['VERIFIED', 'REJECTED'])
  status!: 'VERIFIED' | 'REJECTED';
}

export class ConfirmStarClassDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(5)
  starClass?: number | null;

  @IsBoolean()
  confirmed!: boolean;
}

export class ConfirmGooglePlaceDto {
  @IsOptional()
  @IsString()
  @MaxLength(160)
  googlePlaceId?: string | null;

  @IsBoolean()
  confirmed!: boolean;
}
