// Fallback provider used when iyzico keys are NOT configured. It mimics a
// hosted checkout by pointing the buyer at a local page that auto-confirms the
// order, so the full order flow is testable end to end before real keys arrive.
import { config } from '../config.js';
import type {
  PaymentProvider,
  CreatePaymentInput,
  CreatePaymentResult,
  VerifyPaymentResult,
} from './provider.js';

export class StubProvider implements PaymentProvider {
  readonly name = 'stub';

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const token = 'stub_' + input.orderId;
    // Local mock checkout page (served by the orders module).
    const paymentUrl = `${config.publicUrl}/api/orders/${input.orderId}/mock-pay?token=${token}`;
    return { paymentUrl, token };
  }

  async verifyPayment(token: string): Promise<VerifyPaymentResult> {
    // The mock checkout only ever confirms successfully.
    return { paid: true, paymentId: token.replace('stub_', 'stubpay_') };
  }
}
