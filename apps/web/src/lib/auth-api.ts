import type {
  AdminLoginResendDto,
  AdminLoginStartDto,
  AdminLoginStartResponse,
  AdminLoginVerifyDto,
  AuthResponse,
  ChangePasswordDto,
  LoginPasswordDto,
  OtpRequestResponse,
  OtpStatusResponse,
  ResetPasswordDto,
  SetPasswordDto,
  SignupDto,
} from '@letgethome/types';
import { apiFetch } from './api-client';

export function signupWithPassword(dto: SignupDto) {
  return apiFetch<OtpRequestResponse>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}

export function loginWithPassword(dto: LoginPasswordDto) {
  return apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}

export function fetchOtpStatus(email: string) {
  return apiFetch<OtpStatusResponse>(`/auth/otp/status?email=${encodeURIComponent(email)}`);
}

export function requestAuthOtp(email: string, clientRequestId?: string) {
  return apiFetch<OtpRequestResponse>('/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify({ email, ...(clientRequestId ? { clientRequestId } : {}) }),
  });
}

export function verifyAuthOtp(payload: {
  email: string;
  code: string;
  role?: 'GUEST' | 'OWNER';
  portalRole?: 'GUEST' | 'OWNER';
  name?: string;
  businessName?: string;
}) {
  return apiFetch<AuthResponse>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function forgotPasswordRequest(
  email: string,
  portalRole?: ResetPasswordDto['portalRole'],
  clientRequestId?: string,
) {
  return apiFetch<OtpRequestResponse>('/auth/password/forgot', {
    method: 'POST',
    body: JSON.stringify({
      email,
      ...(portalRole ? { portalRole } : {}),
      ...(clientRequestId ? { clientRequestId } : {}),
    }),
  });
}

export function resetPasswordWithOtp(dto: ResetPasswordDto) {
  return apiFetch<{ success: true; message: string }>('/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}

export function setInitialPassword(dto: SetPasswordDto, accessToken: string) {
  return apiFetch<AuthResponse>('/auth/password/set', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(dto),
  });
}

export function changeAccountPassword(dto: ChangePasswordDto, accessToken: string) {
  return apiFetch<{ success: true }>('/auth/password/change', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(dto),
  });
}

export function adminLoginStart(dto: AdminLoginStartDto) {
  return apiFetch<AdminLoginStartResponse>('/auth/admin/login/start', {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}

export function adminLoginResend(dto: AdminLoginResendDto) {
  return apiFetch<OtpRequestResponse>('/auth/admin/login/resend', {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}

export function adminLoginVerify(dto: AdminLoginVerifyDto) {
  return apiFetch<AuthResponse>('/auth/admin/login/verify', {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}
