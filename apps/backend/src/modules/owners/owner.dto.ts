import { IsObject, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';

export class UpdateOwnerProfileDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) businessName?: string;
  @IsOptional() @IsObject() bankAccountJson?: Record<string, string>;
}

export class CreateOwnerDocumentDto {
  @IsOptional() @IsUUID() propertyId?: string;
  @IsString() @MinLength(2) @MaxLength(60) docType!: string;
  @IsString()
  @MinLength(7)
  @MaxLength(300)
  @Matches(/^docs\/[a-zA-Z0-9._-]+$/, { message: 'storageKey must reference a file in docs/' })
  storageKey!: string;
}

export class ListOwnerBookingsQueryDto {
  @IsOptional() @IsString() @MaxLength(20) status?: string;
  @IsOptional() @IsUUID() propertyId?: string;
  @IsOptional() @IsString() @MaxLength(80) q?: string;
}
