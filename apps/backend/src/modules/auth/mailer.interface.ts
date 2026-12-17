export const MAILER_PROVIDER = Symbol('MAILER_PROVIDER');

export interface MailerProvider {
  sendOtp(email: string, code: string, expiresInMinutes: number): Promise<void>;
}
