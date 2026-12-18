export const WHATSAPP_PROVIDER = Symbol('WHATSAPP_PROVIDER');
export const SMS_PROVIDER = Symbol('SMS_PROVIDER');

export interface WhatsAppProvider {
  sendTemplate(phone: string, templateName: string, variables: Record<string, string>): Promise<void>;
}

export interface SmsProvider {
  sendSms(phone: string, message: string): Promise<void>;
}
