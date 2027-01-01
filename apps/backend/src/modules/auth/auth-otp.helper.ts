import type { OtpRequestResponse } from '@letgethome/types';
import crypto from 'node:crypto';
import type { MailerProvider } from './mailer.interface.js';
import { resolveActiveMailerKind } from './mailer.interface.js';

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RATE_WINDOW_MINUTES = 10;
export const OTP_MAX_PER_EMAIL = 3;
export const OTP_MAX_PER_IP = 10;

export function formatOtpRequestResponse(createdAt: Date, demoCode?: string): OtpRequestResponse {
  const nextResendMs = createdAt.getTime() + OTP_COOLDOWN_SECONDS * 1000;
  const retryAfterSeconds = Math.max(0, Math.ceil((nextResendMs - Date.now()) / 1000));
  return {
    message: 'OTP sent',
    expiresInMinutes: OTP_EXPIRY_MINUTES,
    retryAfterSeconds,
    cooldownSeconds: OTP_COOLDOWN_SECONDS,
    nextResendAt: new Date(nextResendMs).toISOString(),
    sentAt: createdAt.toISOString(),
    mailerProvider: resolveActiveMailerKind(),
    ...(demoCode ? { demoCode } : {}),
  };
}

export function matchAnyActiveOtp(
  email: string,
  code: string,
  candidates: Array<{ id: string; codeHash: string; attempts: number }>,
  hashFn: (e: string, c: string) => string,
) {
  const eligible = candidates.filter((c) => c.attempts < OTP_MAX_ATTEMPTS);
  if (eligible.length === 0) return { status: 'locked' as const, eligibleCount: 0 };
  const actualHash = Buffer.from(hashFn(email, code), 'hex');
  const matched = eligible.find((c) => {
    const expectedHash = Buffer.from(c.codeHash, 'hex');
    return expectedHash.length === actualHash.length && crypto.timingSafeEqual(expectedHash, actualHash);
  });
  if (!matched) {
    return { status: 'mismatch' as const, latestId: eligible[0].id, eligibleCount: eligible.length };
  }
  return { status: 'matched' as const, otp: matched, eligibleCount: eligible.length };
}

export function sendSignupNoticeMail(mailer: MailerProvider, email: string): Promise<void> {
  return mailer.sendEmail(
    email,
    'Let Get Home sign-up attempt',
    '<p>Someone attempted to create a Let Get Home account using your email. If this was you, sign in or use Forgot password.</p>',
    'Someone attempted to create a Let Get Home account using your email. If this was you, sign in or use Forgot password.',
  );
}
