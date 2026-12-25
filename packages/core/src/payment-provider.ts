/**
 * Strictly separated payment provider contract.
 * Implemented per merchant store (Razorpay / Stripe / COD / Mock) using credentials
 * decrypted from `store_payment_providers` — NEVER global platform credentials.
 */

export type MerchantPaymentProviderKey = 'razorpay' | 'stripe' | 'cod' | 'mock';

export interface CreatePaymentIntentInput {
  tenantId: string;
  orderNumber: string;
  amountMinor: number;
  currency: string;
  customerEmail: string;
  customerName?: string;
  metadata?: Record<string, string>;
}

export interface PaymentIntentResult {
  provider: MerchantPaymentProviderKey;
  providerOrderId: string;
  amountMinor: number;
  currency: string;
  clientPayload: Record<string, unknown>;
}

export interface VerifyPaymentInput {
  providerOrderId: string;
  providerPaymentId: string;
  signature: string;
}

export interface PaymentProvider {
  readonly key: MerchantPaymentProviderKey;
  createPaymentIntent(input: CreatePaymentIntentInput): Promise<PaymentIntentResult>;
  verifyPayment(input: VerifyPaymentInput): Promise<boolean>;
}
