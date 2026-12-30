import type { OwnerStatus, UserRole } from './index.js';

export type MailerProviderKind = 'resend' | 'smtp' | 'console';

export interface OtpRequestDto {
  email: string;
}

export interface OtpRequestResponse {
  message: string;
  expiresInMinutes: number;
  retryAfterSeconds: number;
  cooldownSeconds: number;
  nextResendAt: string;
  mailerProvider?: MailerProviderKind;
  demoCode?: string;
}

export interface OtpStatusResponse {
  email: string;
  retryAfterSeconds: number;
  cooldownSeconds: number;
  nextResendAt: string | null;
  mailerProvider?: MailerProviderKind;
}

export interface OtpVerifyDto {
  email: string;
  code: string;
  role?: UserRole.GUEST | UserRole.OWNER;
  name?: string;
  businessName?: string;
}

export interface SignupDto {
  name: string;
  email: string;
  phone?: string;
  password: string;
  confirmPassword: string;
  referralCode?: string;
  role?: UserRole.GUEST | UserRole.OWNER;
  businessName?: string;
}

export interface LoginPasswordDto {
  email: string;
  password: string;
  expectedRole?: UserRole;
}

export interface ResetPasswordDto {
  email: string;
  code: string;
  password: string;
  confirmPassword: string;
  portalRole?: UserRole;
}

export interface SetPasswordDto {
  password: string;
  confirmPassword: string;
}

export interface ChangePasswordDto {
  currentPassword: string;
  password: string;
  confirmPassword: string;
}

export interface AdminLoginStartDto {
  email: string;
  password: string;
}

export interface AdminLoginStartResponse {
  requiresOtp?: boolean;
  challengeToken?: string;
  auth?: AuthResponse;
  otpTargetHint?: string;
  message: string;
  expiresInMinutes?: number;
  retryAfterSeconds?: number;
  cooldownSeconds?: number;
  nextResendAt?: string;
  mailerProvider?: MailerProviderKind;
  demoCode?: string;
}

export interface AdminLoginResendDto {
  challengeToken: string;
}

export interface AdminLoginVerifyDto {
  challengeToken: string;
  code: string;
}

export interface UserProfileResponse {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  referralCode?: string;
  role: UserRole;
  ownerStatus?: OwnerStatus;
  hasPassword?: boolean;
  needsPasswordSetup?: boolean;
  mustChangePassword?: boolean;
  emailVerified?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  user: UserProfileResponse;
}
