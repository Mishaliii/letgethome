import { IsEmail, IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { UserRole } from '@letgethome/types';

export class RequestOtpDto {
  @IsEmail()
  email!: string;
}

export class VerifyOtpDto {
  @IsEmail()
  email!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP code must be 6 digits' })
  code!: string;

  @IsOptional()
  @IsEnum([UserRole.GUEST, UserRole.OWNER], { message: 'Role must be GUEST or OWNER' })
  role?: UserRole.GUEST | UserRole.OWNER;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  businessName?: string;
}
