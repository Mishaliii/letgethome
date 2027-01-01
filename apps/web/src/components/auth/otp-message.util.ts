import type { MailerProviderKind, OtpRequestResponse } from '@letgethome/types';

export const PENDING_OTP_STORAGE_KEY = 'lgh_pending_auth_otp';
export const OTP_CHECK_SPAM_HINT =
  "Didn't get the email? Check your Spam or Promotions folder, or wait until the timer finishes to resend.";

export interface PendingOtpState {
  email?: string;
  mode?: 'signin' | 'signup';
  role?: 'GUEST' | 'OWNER' | 'ADMIN';
}

export function createClientRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function formatOtpSentTime(sentAt?: string): string {
  const date = sentAt ? new Date(sentAt) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatOtpSentMessage(
  email: string,
  res: { mailerProvider?: MailerProviderKind; expiresInMinutes?: number; sentAt?: string } | OtpRequestResponse,
): string {
  const timeStr = formatOtpSentTime(res.sentAt);
  if (res.mailerProvider === 'console') {
    return timeStr
      ? `Email is not configured. The code was printed in the server terminal. Sent at ${timeStr}.`
      : 'Email is not configured. The code was printed in the server terminal.';
  }
  const timeSuffix = timeStr ? ` at ${timeStr}` : '';
  return `Verification code sent to ${email}${timeSuffix} (expires in ${res.expiresInMinutes ?? 10} mins). Check Spam if needed.`;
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
