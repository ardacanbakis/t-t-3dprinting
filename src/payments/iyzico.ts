// iyzico Checkout Form (3DS) implementation of PaymentProvider.
//
// Flow:
//   1. createPayment -> POST /payment/iyzipos/checkoutform/initialize/auth/ecom
//      returns { token, paymentPageUrl }. We redirect the buyer to paymentPageUrl.
//   2. iyzico redirects back to callbackUrl with `token` (form POST).
//   3. verifyPayment -> POST /payment/iyzipos/checkoutform/auth/ecom/detail
//      with the token; paymentStatus === 'SUCCESS' means paid.
//
// Auth uses iyzico's HMACSHA256 authorization header (v2 / IYZWSv2).
import crypto from 'crypto';
import { config } from '../config.js';
import type {
  PaymentProvider,
  CreatePaymentInput,
  CreatePaymentResult,
  VerifyPaymentResult,
} from './provider.js';

function randomKey(): string {
  return crypto.randomBytes(12).toString('hex');
}

// Build the IYZWSv2 Authorization header.
function authHeader(uriPath: string, body: string, apiKey: string, secretKey: string, randomString: string) {
  const payload = randomString + uriPath + body;
  const signature = crypto.createHmac('sha256', secretKey).update(payload).digest('hex');
  const authString = `apiKey:${apiKey}&randomKey:${randomString}&signature:${signature}`;
  const base64 = Buffer.from(authString).toString('base64');
  return `IYZWSv2 ${base64}`;
}

async function iyzicoPost(uriPath: string, body: Record<string, unknown>) {
  const { apiKey, secretKey, baseUrl } = config.iyzico;
  const randomString = randomKey();
  const bodyStr = JSON.stringify(body);
  const res = await fetch(baseUrl.replace(/\/$/, '') + uriPath, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader(uriPath, bodyStr, apiKey, secretKey, randomString),
      'x-iyzi-rnd': randomString,
    },
    body: bodyStr,
  });
  return res.json() as Promise<any>;
}

export class IyzicoProvider implements PaymentProvider {
  readonly name = 'iyzico';

  async createPayment(input: CreatePaymentInput): Promise<CreatePaymentResult> {
    const uriPath = '/payment/iyzipos/checkoutform/initialize/auth/ecom';
    const price = input.subtotal.toFixed(2);

    const body = {
      locale: 'tr',
      conversationId: input.orderId,
      price,
      paidPrice: price,
      currency: 'TRY',
      basketId: input.orderId,
      paymentGroup: 'PRODUCT',
      callbackUrl: input.callbackUrl,
      enabledInstallments: [1, 2, 3, 6, 9],
      buyer: {
        id: input.customer?.email || 'guest',
        name: input.customer?.name?.split(' ')[0] || 'Misafir',
        surname: input.customer?.name?.split(' ').slice(1).join(' ') || 'Müşteri',
        email: input.customer?.email || 'guest@ttprinting.co',
        identityNumber: '11111111111',
        registrationAddress: 'Türkiye',
        city: 'Istanbul',
        country: 'Turkey',
        ip: '85.34.78.112',
      },
      shippingAddress: {
        contactName: input.customer?.name || 'Misafir Müşteri',
        city: 'Istanbul',
        country: 'Turkey',
        address: 'Türkiye',
      },
      billingAddress: {
        contactName: input.customer?.name || 'Misafir Müşteri',
        city: 'Istanbul',
        country: 'Turkey',
        address: 'Türkiye',
      },
      basketItems: input.lineItems.map((li) => ({
        id: li.productId,
        name: li.name,
        category1: '3D Print',
        itemType: 'PHYSICAL',
        price: (li.price * li.qty).toFixed(2),
      })),
    };

    const result = await iyzicoPost(uriPath, body);
    if (result.status !== 'success' || !result.paymentPageUrl) {
      throw new Error(`iyzico init failed: ${result.errorMessage || JSON.stringify(result)}`);
    }
    return { paymentUrl: result.paymentPageUrl, token: result.token, raw: result };
  }

  async verifyPayment(token: string): Promise<VerifyPaymentResult> {
    const uriPath = '/payment/iyzipos/checkoutform/auth/ecom/detail';
    const result = await iyzicoPost(uriPath, { locale: 'tr', token });
    const paid = result.status === 'success' && result.paymentStatus === 'SUCCESS';
    return { paid, paymentId: result.paymentId, raw: result };
  }
}
