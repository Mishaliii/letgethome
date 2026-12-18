export const PAYMENT_PROVIDER = Symbol('PAYMENT_PROVIDER');

export interface PaymentProvider {
  readonly providerName: 'MOCK' | 'RAZORPAY';
  createOrder(amountPaise: number, receipt: string): Promise<{ providerOrderId: string }>;
  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean;
  refundPayment(providerPaymentId: string, amountPaise: number): Promise<{ providerRefundId: string }>;
}
