import type Stripe from "stripe";
import {
  expandableId,
  parseOrderId,
  TypedStripeEventHandler,
  type ResolvedEventAction,
} from "@/services/webhooks/handlers/stripe-event-handler";

type PaidSessionEventType =
  | "checkout.session.completed"
  | "checkout.session.async_payment_succeeded";

/**
 * A Checkout session finished. Card payments arrive as `completed` with
 * payment_status 'paid'; delayed methods arrive as `completed` + 'unpaid'
 * first and later as `async_payment_succeeded`. Only a paid session marks
 * the order paid. Adaptive Pricing is disabled on our sessions, so
 * amount_total/currency are in the order's currency and comparable to it.
 */
export class CheckoutSessionPaidHandler extends TypedStripeEventHandler<PaidSessionEventType> {
  constructor() {
    super(["checkout.session.completed", "checkout.session.async_payment_succeeded"]);
  }

  protected async handle(
    event: Extract<Stripe.Event, { type: PaidSessionEventType }>,
  ): Promise<ResolvedEventAction> {
    const session = event.data.object;
    const orderId = parseOrderId(session.metadata?.order_id, session.client_reference_id);

    if (session.payment_status !== "paid") {
      return { orderId, action: "none" };
    }

    return {
      orderId,
      action: "mark_paid",
      paymentIntentId: expandableId(session.payment_intent),
      amountMinor: session.amount_total ?? undefined,
      currency: session.currency ?? undefined,
    };
  }
}
