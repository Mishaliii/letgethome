import { IsBoolean, IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateAdminTeamDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsEmail()
  email!: string;
}

export class AdminTeamStatusDto {
  @IsBoolean()
  isActive!: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class AdminEmailChangeRequestDto {
  @IsEmail()
  newEmail!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  clientRequestId?: string;
}

export class AdminEmailChangeConfirmDto {
  @IsEmail()
  newEmail!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'Verification code must be 6 digits' })
  code!: string;
}

export class AdminUnlockEmailDto {
  @IsEmail()
  email!: string;
}
