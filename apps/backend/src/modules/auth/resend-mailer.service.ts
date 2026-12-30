import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { isReservedTestRecipient, type MailerProvider } from './mailer.interface.js';

type FetchLike = typeof fetch;

@Injectable()
export class ResendMailerProvider implements MailerProvider {
  private readonly logger = new Logger(ResendMailerProvider.name);
  private readonly apiKey: string;
  private readonly fromAddress: string;
  private readonly fetchImpl: FetchLike;

  constructor(options?: { apiKey?: string; fromAddress?: string; fetchImpl?: FetchLike }) {
    this.apiKey = options?.apiKey ?? (process.env.RESEND_API_KEY?.trim() || '');
    this.fromAddress =
      options?.fromAddress ??
      (process.env.MAIL_FROM?.trim() ||
        process.env.SMTP_FROM?.trim() ||
        'Let Get Home <no-reply@letgethome.com>');
    this.fetchImpl = options?.fetchImpl ?? globalThis.fetch;
  }

  async sendOtp(email: string, code: string, expiresInMinutes: number): Promise<void> {
    const subject = 'Your Let Get Home verification code';
    const text = [
      `Your Let Get Home verification code is ${code}.`,
      `This code expires in ${expiresInMinutes} minutes.`,
      'If you did not request this email, you can safely ignore it.',
    ].join(' ');
    const html = [
      '<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">',
      '<h2 style="margin:0 0 12px;color:#FF8B00">Let Get Home</h2>',
      '<p style="margin:0 0 12px;font-size:15px">Use this 6-digit verification code to continue:</p>',
      `<p style="font-size:30px;font-weight:700;letter-spacing:6px;margin:16px 0;color:#111">${code}</p>`,
      `<p style="margin:0 0 8px;font-size:13px;color:#444">This code expires in ${expiresInMinutes} minutes.</p>`,
      '<p style="margin:0;font-size:12px;color:#666">If you did not request this code, please ignore this email.</p>',
      '</div>',
    ].join('');
    await this.sendEmail(email, subject, html, text);
  }

  async sendGiftCard(email: string, code: string, amountPaise: number, expiresAt: Date): Promise<void> {
    const amountInr = Math.round(amountPaise / 100);
    const subject = `You received a ₹${amountInr} Let Get Home gift card`;
    const text = `Your Let Get Home gift card code is ${code} (value ₹${amountInr}, expires ${expiresAt.toDateString()}).`;
    const html = `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111"><h2 style="margin:0 0 12px;color:#FF8B00">Let Get Home Gift Card</h2><p>You received a <strong>₹${amountInr}</strong> gift card.</p><p style="font-size:22px;font-weight:700;letter-spacing:3px;margin:16px 0">${code}</p><p style="font-size:13px;color:#555">Valid until ${expiresAt.toDateString()}.</p></div>`;
    await this.sendEmail(email, subject, html, text);
  }

  async sendEmail(to: string, subject: string, html: string, text: string): Promise<void> {
    if (isReservedTestRecipient(to)) {
      const domain = to.trim().toLowerCase().split('@')[1] ?? 'unknown';
      this.logger.warn(`Skipped Resend email to reserved/test domain (${domain})`);
      return;
    }
    if (!this.apiKey) {
      this.logger.error('Resend API key missing when ResendMailerProvider was called.');
      throw new ServiceUnavailableException('Email delivery is not configured.');
    }

    const safeSubject = subject.trim() || 'Let Get Home Notification';
    const safeText = text.trim() || safeSubject;

    try {
      const response = await this.fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromAddress,
          to: [to],
          subject: safeSubject,
          html,
          text: safeText,
        }),
      });

      if (!response.ok) {
        this.logger.error(`Resend email delivery failed with status ${response.status}`);
        throw new ServiceUnavailableException('Unable to send email right now. Please try again shortly.');
      }
      this.logger.log('Email dispatched via Resend.');
    } catch (err) {
      if (err instanceof ServiceUnavailableException) {
        throw err;
      }
      this.logger.error('Resend email request failed due to network error.');
      throw new ServiceUnavailableException('Unable to send email right now. Please try again shortly.');
    }
  }
}
