import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PASSWORD_POLICY, UserRole } from '@letgethome/types';

export class RequestOtpDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  clientRequestId?: string;
}

export class VerifyOtpDto {
  @IsEmail()
  @MaxLength(254)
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

  @IsOptional()
  @IsEnum([UserRole.GUEST, UserRole.OWNER], { message: 'Portal role must be GUEST or OWNER' })
  portalRole?: UserRole.GUEST | UserRole.OWNER;
}

export class SignupDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.GUEST_MIN_LENGTH)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  password!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.GUEST_MIN_LENGTH)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  confirmPassword!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  referralCode?: string;

  @IsOptional()
  @IsEnum([UserRole.GUEST, UserRole.OWNER], { message: 'Role must be GUEST or OWNER' })
  role?: UserRole.GUEST | UserRole.OWNER;

  @IsOptional()
  @IsString()
  @Matches(/^[+\d][\d\s()-]{6,19}$/, { message: 'Enter a valid phone number' })
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  businessName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  clientRequestId?: string;
}

export class LoginPasswordDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsEnum(UserRole, { message: 'expectedRole must be GUEST, OWNER, or ADMIN' })
  expectedRole?: UserRole;
}

export class ForgotPasswordDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsEnum(UserRole, { message: 'portalRole must be GUEST, OWNER, or ADMIN' })
  portalRole?: UserRole;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  clientRequestId?: string;
}

export class ResetPasswordDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP code must be 6 digits' })
  code!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.GUEST_MIN_LENGTH)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  password!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.GUEST_MIN_LENGTH)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  confirmPassword!: string;

  @IsOptional()
  @IsEnum(UserRole, { message: 'portalRole must be GUEST, OWNER, or ADMIN' })
  portalRole?: UserRole;
}

export class SetPasswordDto {
  @IsString()
  @MinLength(PASSWORD_POLICY.GUEST_MIN_LENGTH)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  password!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.GUEST_MIN_LENGTH)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  confirmPassword!: string;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  currentPassword!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.GUEST_MIN_LENGTH)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  password!: string;

  @IsString()
  @MinLength(PASSWORD_POLICY.GUEST_MIN_LENGTH)
  @MaxLength(PASSWORD_POLICY.MAX_LENGTH)
  confirmPassword!: string;
}

export class AdminLoginStartDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  clientRequestId?: string;
}

export class AdminLoginResendDto {
  @IsString()
  @MinLength(20)
  @MaxLength(1024)
  challengeToken!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  clientRequestId?: string;
}

export class AdminLoginVerifyDto {
  @IsString()
  @MinLength(20)
  @MaxLength(1024)
  challengeToken!: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP code must be 6 digits' })
  code!: string;
}
