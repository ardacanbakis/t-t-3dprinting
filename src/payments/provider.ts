// PaymentProvider interface — keeps payment logic swappable/testable.
export interface PaymentLineItem {
  productId: string;
  name: string;
  price: number; // TRY, integer
  qty: number;
}

export interface CreatePaymentInput {
  orderId: string;
  subtotal: number; // TRY, integer
  lineItems: PaymentLineItem[];
  customer?: { name?: string; email?: string };
  callbackUrl: string; // where iyzico returns the buyer after payment
}

export interface CreatePaymentResult {
  // Hosted checkout URL the frontend redirects the buyer to.
  paymentUrl: string;
  // Provider token used later to verify/retrieve the payment result.
  token?: string;
  raw?: unknown;
}

export interface VerifyPaymentResult {
  paid: boolean;
  paymentId?: string;
  raw?: unknown;
}

export interface PaymentProvider {
  readonly name: string;
  createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult>;
  // Verify a callback/webhook (token from iyzico) and report final status.
  verifyPayment(token: string): Promise<VerifyPaymentResult>;
}
