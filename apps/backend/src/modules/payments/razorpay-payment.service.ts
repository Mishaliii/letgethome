import { Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import type { PaymentProvider } from './payment-provider.interface.js';

@Injectable()
export class RazorpayPaymentProvider implements PaymentProvider {
  readonly providerName = 'RAZORPAY' as const;

  private getClient(): Razorpay {
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    if (!key_id || !key_secret) {
      throw new Error('RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required for RAZORPAY mode');
    }
    return new Razorpay({ key_id, key_secret });
  }

  async createOrder(amountPaise: number, receipt: string): Promise<{ providerOrderId: string }> {
    const order = await this.getClient().orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt,
    });
    return { providerOrderId: order.id };
  }

  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !signature) return false;
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(signature, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  async refundPayment(providerPaymentId: string, amountPaise: number): Promise<{ providerRefundId: string }> {
    const refund = await this.getClient().payments.refund(providerPaymentId, { amount: amountPaise });
    return { providerRefundId: refund.id };
  }
}
