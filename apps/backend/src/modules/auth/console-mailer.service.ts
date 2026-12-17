import { Injectable, Logger } from '@nestjs/common';
import type { MailerProvider } from './mailer.interface.js';

@Injectable()
export class ConsoleMailerProvider implements MailerProvider {
  private readonly logger = new Logger(ConsoleMailerProvider.name);

  async sendOtp(email: string, code: string, expiresInMinutes: number): Promise<void> {
    this.logger.log(`[DEMO OTP] To: ${email} | Code: ${code} | Expires in ${expiresInMinutes}m`);
  }
}
