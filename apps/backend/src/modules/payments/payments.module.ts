import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MockPaymentProvider } from './mock-payment.service.js';
import { PAYMENT_PROVIDER } from './payment-provider.interface.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsRepository } from './payments.repository.js';
import { PaymentsService } from './payments.service.js';
import { RazorpayPaymentProvider } from './razorpay-payment.service.js';

@Module({
  imports: [AuthModule],
  controllers: [PaymentsController],
  providers: [
    PaymentsRepository,
    PaymentsService,
    MockPaymentProvider,
    RazorpayPaymentProvider,
    {
      provide: PAYMENT_PROVIDER,
      useFactory: (mock: MockPaymentProvider, razorpay: RazorpayPaymentProvider) =>
        process.env.PAYMENT_PROVIDER === 'RAZORPAY' ? razorpay : mock,
      inject: [MockPaymentProvider, RazorpayPaymentProvider],
    },
  ],
  exports: [PaymentsService, PAYMENT_PROVIDER],
})
export class PaymentsModule {}
