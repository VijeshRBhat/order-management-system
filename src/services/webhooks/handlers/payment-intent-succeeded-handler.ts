import type Stripe from "stripe";
import {
  parseOrderId,
  TypedStripeEventHandler,
  type ResolvedEventAction,
} from "@/services/webhooks/handlers/stripe-event-handler";

/**
 * Second, independent "paid" signal (Checkout copies order_id onto the
 * PaymentIntent metadata). Arriving after checkout.session.completed it is a
 * noop in apply_stripe_event; arriving first it marks the order paid.
 * Adaptive Pricing is disabled on our sessions, so the intent is charged in
 * the order's currency and its amount is comparable to the order total.
 */
export class PaymentIntentSucceededHandler extends TypedStripeEventHandler<"payment_intent.succeeded"> {
  constructor() {
    super(["payment_intent.succeeded"]);
  }

  protected async handle(event: Stripe.PaymentIntentSucceededEvent): Promise<ResolvedEventAction> {
    const intent = event.data.object;
    return {
      orderId: parseOrderId(intent.metadata.order_id),
      action: "mark_paid",
      paymentIntentId: intent.id,
      amountMinor: intent.amount_received,
      currency: intent.currency,
    };
  }
}
