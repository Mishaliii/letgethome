import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  buildOtpEmailContent,
  formatFromAddress,
  resolveReplyToAddress,
  shouldSkipNonProdMail,
  type MailerProvider,
} from './mailer.interface.js';

@Injectable()
export class SmtpMailerProvider implements MailerProvider {
  private readonly logger = new Logger(SmtpMailerProvider.name);
  private readonly transporter: Transporter;
  private readonly fromAddress: string;
  private readonly replyToAddress: string;

  constructor() {
    const host = process.env.SMTP_HOST?.trim() || '';
    const port = Number(process.env.SMTP_PORT || 587);
    const user = process.env.SMTP_USER?.trim() || '';
    const pass = process.env.SMTP_PASS || '';
    const rawFrom = process.env.SMTP_FROM?.trim() || process.env.MAIL_FROM?.trim() || user || 'no-reply@letgethome.com';
    this.fromAddress = formatFromAddress(rawFrom);
    this.replyToAddress = resolveReplyToAddress(this.fromAddress);

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      ...(user ? { auth: { user, pass } } : {}),
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }

  async sendOtp(email: string, code: string, expiresInMinutes: number): Promise<void> {
    const { subject, html, text } = buildOtpEmailContent(code, expiresInMinutes);
    await this.sendEmail(email, subject, html, text);
  }

  async sendGiftCard(email: string, code: string, amountPaise: number, expiresAt: Date): Promise<void> {
    const amountInr = Math.round(amountPaise / 100);
    const subject = `You received a ₹${amountInr} Let Get Home gift card`;
    const text = `Your Let Get Home gift card code is ${code} (value ₹${amountInr}, expires ${expiresAt.toDateString()}).`;
    const html = `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:20px;color:#111"><h2 style="margin:0 0 12px;color:#C94F00">Let Get Home Gift Card</h2><p>You received a <strong>₹${amountInr}</strong> gift card.</p><p style="font-size:22px;font-weight:700;letter-spacing:3px;margin:16px 0">${code}</p><p style="font-size:13px;color:#555">Valid until ${expiresAt.toDateString()}.</p></div>`;
    await this.sendEmail(email, subject, html, text);
  }

  async sendEmail(to: string, subject: string, html: string, text: string): Promise<void> {
    const gate = shouldSkipNonProdMail(to, this.fromAddress);
    if (gate.skip) {
      const domain = to.trim().toLowerCase().split('@')[1] ?? 'unknown';
      this.logger.warn(`Skipped SMTP email (${gate.reason}) to domain=${domain}`);
      return;
    }

    const safeSubject = subject.trim() || 'Let Get Home Notification';
    const safeText = text.trim() || safeSubject;

    try {
      const info = await this.transporter.sendMail({
        from: this.fromAddress,
        replyTo: resolveReplyToAddress(this.fromAddress),
        to,
        subject: safeSubject,
        text: safeText,
        html,
      });
      this.logger.log(`Email dispatched via SMTP (messageId=${info.messageId})`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'SMTP error';
      this.logger.error(`SMTP email delivery failed: ${message}`);
      throw new ServiceUnavailableException('Unable to send email right now. Please try again shortly.');
    }
  }
}
