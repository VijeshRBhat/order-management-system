/**
 * Payment provider abstraction. Services depend on this interface rather than
 * the Stripe SDK (dependency inversion), so checkout/refund/expiry logic is
 * provider-agnostic and can be exercised with a fake.
 */

export interface CheckoutLine {
  name: string;
  unitAmountMinor: number;
  quantity: number;
}

export interface CreateCheckoutSessionInput {
  orderId: string;
  customerEmail: string;
  currency: string;
  lines: CheckoutLine[];
  expiresAt: Date;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutSessionRef {
  id: string;
  url: string;
}

export type CheckoutSessionState = "open" | "complete" | "expired";

export type ExpireSessionResult = "expired" | "already_expired" | "already_complete";

/**
 * What became of the payment of a complete Checkout session:
 * - succeeded: captured and not (fully) refunded.
 * - processing: a delayed method (e.g. Bacs) has not settled yet.
 * - failed: the payment can no longer succeed.
 * - refunded: captured, then fully refunded.
 */
export type CompletedPaymentStatus = "succeeded" | "processing" | "failed" | "refunded";

export interface CompletedPayment {
  status: CompletedPaymentStatus;
  paymentIntentId: string | null;
}

export interface RefundRef {
  id: string;
}

export interface PaymentGateway {
  createCheckoutSession(input: CreateCheckoutSessionInput): Promise<CheckoutSessionRef>;
  getCheckoutSessionState(sessionId: string): Promise<CheckoutSessionState>;
  /** Hosted payment URL of a session that can still be paid, or null once it is complete/expired. */
  getOpenCheckoutUrl(sessionId: string): Promise<string | null>;
  /** Close an open session so it can no longer be paid. Safe to call repeatedly. */
  expireCheckoutSession(sessionId: string): Promise<ExpireSessionResult>;
  /** Payment state behind a session that expireCheckoutSession reported as already complete. */
  getCompletedPayment(sessionId: string): Promise<CompletedPayment>;
  /** The order id we wrote into the PaymentIntent metadata, if any. */
  getPaymentIntentOrderId(paymentIntentId: string): Promise<string | null>;
  /**
   * Full refund of a captured payment. Idempotent per (order, payment), also
   * after Stripe's 24h idempotency-key window: a payment that is already fully
   * refunded resolves to its existing refund instead of failing.
   */
  refundPayment(input: { orderId: string; paymentIntentId: string }): Promise<RefundRef>;
}
