import { Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import type { PaymentProvider } from './payment-provider.interface.js';

@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  readonly providerName = 'MOCK' as const;

  async createOrder(_amountPaise: number, _receipt: string): Promise<{ providerOrderId: string }> {
    return { providerOrderId: `mock_order_${crypto.randomUUID()}` };
  }

  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET || 'mock-webhook-secret';
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(signature, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  async refundPayment(_providerPaymentId: string, _amountPaise: number): Promise<{ providerRefundId: string }> {
    return { providerRefundId: `mock_refund_${crypto.randomUUID()}` };
  }
}
