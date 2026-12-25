import type { OtpRequestResponse } from '@letgethome/types';

export function formatOtpSentMessage(email: string, res: OtpRequestResponse): string {
  if (res.mailerProvider === 'console') {
    return 'Email is not configured. The code was printed in the server terminal.';
  }
  return `Verification code sent to ${email} (expires in ${res.expiresInMinutes} mins).`;
}
