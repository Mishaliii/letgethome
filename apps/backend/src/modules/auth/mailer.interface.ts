import type { MailerProviderKind } from '@letgethome/types';

export const MAILER_PROVIDER = Symbol('MAILER_PROVIDER');

export interface MailerProvider {
  sendOtp(email: string, code: string, expiresInMinutes: number): Promise<void>;
  sendGiftCard(email: string, code: string, amountPaise: number, expiresAt: Date): Promise<void>;
  sendEmail(to: string, subject: string, html: string, text: string): Promise<void>;
}

const RESERVED_EXACT_DOMAINS = new Set([
  'example.com',
  'example.org',
  'example.net',
  'localhost',
]);

const RESERVED_SUFFIXES = ['.example.com', '.example.org', '.example.net', '.test', '.invalid', '.localhost'];

export function isReservedTestRecipient(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  if (!domain) return true;
  if (RESERVED_EXACT_DOMAINS.has(domain)) return true;
  return RESERVED_SUFFIXES.some((suffix) => domain.endsWith(suffix));
}

export function resolveActiveMailerKind(): MailerProviderKind {
  if (process.env.NODE_ENV === 'test') {
    return 'console';
  }
  const configured = process.env.MAIL_PROVIDER?.trim().toLowerCase();
  if (configured === 'console' || configured === 'smtp' || configured === 'resend') {
    return configured;
  }
  if (process.env.RESEND_API_KEY?.trim()) {
    return 'resend';
  }
  if (process.env.SMTP_HOST?.trim()) {
    return 'smtp';
  }
  return 'console';
}
