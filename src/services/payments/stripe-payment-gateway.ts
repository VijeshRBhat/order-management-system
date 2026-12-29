import "server-only";
import type Stripe from "stripe";
import { PaymentProviderError } from "@/lib/errors";
import { getStripe } from "@/lib/stripe/client";
import type {
  CheckoutSessionRef,
  CheckoutSessionState,
  CompletedPayment,
  CompletedPaymentStatus,
  CreateCheckoutSessionInput,
  ExpireSessionResult,
  PaymentGateway,
  RefundRef,
} from "@/services/payments/payment-gateway";

/** Stripe Checkout implementation of PaymentGateway. */
export class StripePaymentGateway implements PaymentGateway {
  constructor(private readonly stripe: Stripe = getStripe()) {}

  async createCheckoutSession(input: CreateCheckoutSessionInput): Promise<CheckoutSessionRef> {
    const session = await this.call("checkout.sessions.create", () =>
      this.stripe.checkout.sessions.create(
        {
          mode: "payment",
          // Charge in the order's currency only. With Adaptive Pricing the
          // customer may pay a converted amount in their local currency, which
          // never matches the order total and would be refunded as a conflict.
          adaptive_pricing: { enabled: false },
          customer_email: input.customerEmail,
          client_reference_id: input.orderId,
          line_items: input.lines.map((line) => ({
            quantity: line.quantity,
            price_data: {
              currency: input.currency,
              unit_amount: line.unitAmountMinor,
              product_data: { name: line.name },
            },
          })),
          metadata: { order_id: input.orderId },
          payment_intent_data: { metadata: { order_id: input.orderId } },
          expires_at: Math.floor(input.expiresAt.getTime() / 1000),
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
        },
        { idempotencyKey: `checkout-session-${input.orderId}` },
      ),
    );

    if (!session.url) {
      throw new PaymentProviderError("Stripe did not return a checkout URL.");
    }
    return { id: session.id, url: session.url };
  }

  async getCheckoutSessionState(sessionId: string): Promise<CheckoutSessionState> {
    const session = await this.call("checkout.sessions.retrieve", () =>
      this.stripe.checkout.sessions.retrieve(sessionId),
    );
    return this.toState(session.status);
  }

  async getOpenCheckoutUrl(sessionId: string): Promise<string | null> {
    const session = await this.call("checkout.sessions.retrieve", () =>
      this.stripe.checkout.sessions.retrieve(sessionId),
    );
    return this.toState(session.status) === "open" ? session.url : null;
  }

  async expireCheckoutSession(sessionId: string): Promise<ExpireSessionResult> {
    const state = await this.getCheckoutSessionState(sessionId);
    if (state === "complete") return "already_complete";
    if (state === "expired") return "already_expired";

    try {
      await this.stripe.checkout.sessions.expire(sessionId);
      return "expired";
    } catch (error) {
      // Lost a race with completion or another expiry: re-read the truth.
      const after = await this.getCheckoutSessionState(sessionId);
      if (after === "complete") return "already_complete";
      if (after === "expired") return "already_expired";
      this.log("checkout.sessions.expire", error);
      throw new PaymentProviderError();
    }
  }

  async getCompletedPayment(sessionId: string): Promise<CompletedPayment> {
    const session = await this.call("checkout.sessions.retrieve", () =>
      this.stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["payment_intent.latest_charge"],
      }),
    );
    const intent = session.payment_intent;
    if (!intent || typeof intent === "string") {
      return { status: "processing", paymentIntentId: intent ?? null };
    }
    return { status: this.toPaymentStatus(intent), paymentIntentId: intent.id };
  }

  async getPaymentIntentOrderId(paymentIntentId: string): Promise<string | null> {
    const intent = await this.call("paymentIntents.retrieve", () =>
      this.stripe.paymentIntents.retrieve(paymentIntentId),
    );
    return intent.metadata.order_id ?? null;
  }

  async refundPayment(input: { orderId: string; paymentIntentId: string }): Promise<RefundRef> {
    // A replay after the idempotency key expired (24h) would otherwise fail with
    // charge_already_refunded and make the webhook return 500 for days.
    const existing = await this.findFullRefund(input.paymentIntentId);
    if (existing) return existing;

    const refund = await this.call("refunds.create", () =>
      this.stripe.refunds.create(
        {
          payment_intent: input.paymentIntentId,
          metadata: { order_id: input.orderId },
        },
        { idempotencyKey: `refund-${input.orderId}-${input.paymentIntentId}` },
      ),
    );
    return { id: refund.id };
  }

  private async findFullRefund(paymentIntentId: string): Promise<RefundRef | null> {
    const intent = await this.call("paymentIntents.retrieve", () =>
      this.stripe.paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] }),
    );
    const charge = intent.latest_charge;
    if (!charge || typeof charge === "string" || !charge.refunded) return null;
    const refunds = await this.call("refunds.list", () =>
      this.stripe.refunds.list({ payment_intent: paymentIntentId, limit: 1 }),
    );
    const latest = refunds.data[0];
    return latest ? { id: latest.id } : null;
  }

  private toPaymentStatus(intent: Stripe.PaymentIntent): CompletedPaymentStatus {
    const charge = intent.latest_charge;
    if (charge && typeof charge !== "string" && charge.refunded) return "refunded";
    if (intent.status === "succeeded") return "succeeded";
    if (intent.status === "canceled" || intent.status === "requires_payment_method") return "failed";
    return "processing";
  }

  private toState(status: Stripe.Checkout.Session.Status | null): CheckoutSessionState {
    if (status === "complete") return "complete";
    if (status === "expired") return "expired";
    return "open";
  }

  private async call<T>(operation: string, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      this.log(operation, error);
      throw new PaymentProviderError();
    }
  }

  private log(operation: string, error: unknown): void {
    const e = error as Partial<Stripe.errors.StripeError> | undefined;
    console.error(`[stripe] ${operation} failed`, {
      type: e?.type,
      code: e?.code,
      message: e?.message,
      requestId: e?.requestId,
    });
  }
}
