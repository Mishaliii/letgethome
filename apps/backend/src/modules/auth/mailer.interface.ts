import type { MailerProviderKind } from '@letgethome/types';

export const MAILER_PROVIDER = Symbol('MAILER_PROVIDER');

export interface MailerProvider {
  sendOtp(email: string, code: string, expiresInMinutes: number): Promise<void>;
  sendGiftCard(email: string, code: string, amountPaise: number, expiresAt: Date): Promise<void>;
  sendEmail(to: string, subject: string, html: string, text: string): Promise<void>;
}

export function resolveActiveMailerKind(): MailerProviderKind {
  if (process.env.RESEND_API_KEY?.trim()) {
    return 'resend';
  }
  if (process.env.SMTP_HOST?.trim()) {
    return 'smtp';
  }
  return 'console';
}
