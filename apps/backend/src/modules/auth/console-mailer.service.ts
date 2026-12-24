import { Injectable, Logger } from '@nestjs/common';
import type { MailerProvider } from './mailer.interface.js';

@Injectable()
export class ConsoleMailerProvider implements MailerProvider {
  private readonly logger = new Logger(ConsoleMailerProvider.name);

  async sendOtp(email: string, code: string, expiresInMinutes: number): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(`[CONSOLE MAILER] Suppressed OTP log in production for ${email}`);
      return;
    }
    this.logger.log(`[DEMO OTP] To: ${email} | Code: ${code} | Expires in ${expiresInMinutes}m`);
  }

  async sendGiftCard(email: string, code: string, amountPaise: number, expiresAt: Date): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(`[CONSOLE MAILER] Suppressed gift card log in production for ${email}`);
      return;
    }
    this.logger.log(
      `[DEMO GIFT CARD] To: ${email} | Code: ${code} | Amount: ₹${Math.round(amountPaise / 100)} | Expires: ${expiresAt.toISOString()}`,
    );
  }

  async sendEmail(to: string, subject: string, _html: string, text: string): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      this.logger.warn(`[CONSOLE MAILER] Email "${subject}" suppressed in production for ${to}`);
      return;
    }
    this.logger.log(`[DEMO EMAIL] To: ${to} | Subject: ${subject} | ${text}`);
  }
}
