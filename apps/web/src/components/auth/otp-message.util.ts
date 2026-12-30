import type { MailerProviderKind, OtpRequestResponse } from '@letgethome/types';

export const PENDING_OTP_STORAGE_KEY = 'lgh_pending_auth_otp';

export interface PendingOtpState {
  email?: string;
  mode?: 'signin' | 'signup';
  role?: 'GUEST' | 'OWNER' | 'ADMIN';
}

export function formatOtpSentMessage(
  email: string,
  res: { mailerProvider?: MailerProviderKind; expiresInMinutes?: number } | OtpRequestResponse,
): string {
  if (res.mailerProvider === 'console') {
    return 'Email is not configured. The code was printed in the server terminal.';
  }
  return `Verification code sent to ${email} (expires in ${res.expiresInMinutes ?? 10} mins).`;
}

export function loadPendingOtpState(): PendingOtpState | null {
  try {
    const saved = sessionStorage.getItem(PENDING_OTP_STORAGE_KEY);
    return saved ? (JSON.parse(saved) as PendingOtpState) : null;
  } catch {
    return null;
  }
}

export function savePendingOtpState(state: PendingOtpState): void {
  try {
    sessionStorage.setItem(PENDING_OTP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function clearPendingOtpState(): void {
  try {
    sessionStorage.removeItem(PENDING_OTP_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
