import { isIyzicoEnabled } from '../config.js';
import type { PaymentProvider } from './provider.js';
import { IyzicoProvider } from './iyzico.js';
import { StubProvider } from './stub.js';

let provider: PaymentProvider | null = null;

// Selects iyzico when keys are present, otherwise a local stub so the order
// flow works end to end before real credentials are supplied.
export function getPaymentProvider(): PaymentProvider {
  if (!provider) {
    provider = isIyzicoEnabled ? new IyzicoProvider() : new StubProvider();
  }
  return provider;
}
