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

export function extractBareEmail(raw?: string | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/<([^<>]+)>/);
  return (match ? match[1] : trimmed).trim().toLowerCase();
}

export function formatFromAddress(rawFrom?: string): string {
  const bare = extractBareEmail(rawFrom) || 'no-reply@letgethome.com';
  return `Let Get Home <${bare}>`;
}

export function resolveReplyToAddress(fromAddress: string): string {
  const configured = extractBareEmail(process.env.MAIL_REPLY_TO);
  return configured || extractBareEmail(fromAddress) || 'no-reply@letgethome.com';
}

export function resolveMailDevAllowlist(senderHint?: string): Set<string> {
  const rawList = (process.env.MAIL_DEV_ALLOWLIST ?? '')
    .split(',')
    .map((entry) => extractBareEmail(entry))
    .filter(Boolean);
  if (rawList.length > 0) {
    return new Set(rawList);
  }
  const fallback =
    extractBareEmail(process.env.SMTP_USER) ||
    extractBareEmail(process.env.SMTP_FROM) ||
    extractBareEmail(process.env.MAIL_FROM) ||
    extractBareEmail(senderHint);
  return fallback ? new Set([fallback]) : new Set();
}

export function shouldSkipNonProdMail(
  to: string,
  senderHint?: string,
): { skip: boolean; reason?: string } {
  if (isReservedTestRecipient(to)) {
    return { skip: true, reason: 'reserved_domain' };
  }
  if (process.env.NODE_ENV !== 'production' && resolveActiveMailerKind() !== 'console') {
    const allowlist = resolveMailDevAllowlist(senderHint);
    const normalizedTo = extractBareEmail(to);
    if (!normalizedTo || !allowlist.has(normalizedTo)) {
      return { skip: true, reason: 'not_in_dev_allowlist' };
    }
  }
  return { skip: false };
}

export function buildOtpEmailContent(code: string, expiresInMinutes: number): {
  subject: string;
  text: string;
  html: string;
} {
  const subject = `Your Let Get Home code: ${code}`;
  const text = [
    `Your Let Get Home verification code is ${code}.`,
    `This code expires in ${expiresInMinutes} minutes.`,
    'Never share this code with anyone. If you did not request it, you can safely ignore this email.',
  ].join(' ');
  const html = [
    '<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">',
    '<h2 style="margin:0 0 12px;color:#C94F00">Let Get Home</h2>',
    '<p style="margin:0 0 12px;font-size:15px">Use this 6-digit verification code to continue:</p>',
    `<p style="font-size:30px;font-weight:700;letter-spacing:6px;margin:16px 0;color:#111">${code}</p>`,
    `<p style="margin:0 0 8px;font-size:13px;color:#444">This code expires in ${expiresInMinutes} minutes. Never share it with anyone.</p>`,
    '<p style="margin:0;font-size:12px;color:#666">If you did not request this email, please ignore it.</p>',
    '</div>',
  ].join('');
  return { subject, text, html };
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
