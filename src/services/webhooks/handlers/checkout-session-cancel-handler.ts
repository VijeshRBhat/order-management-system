import type Stripe from "stripe";
import {
  parseOrderId,
  TypedStripeEventHandler,
  type ResolvedEventAction,
} from "@/services/webhooks/handlers/stripe-event-handler";

type CancelSessionEventType = "checkout.session.expired" | "checkout.session.async_payment_failed";

/**
 * The session can no longer produce a payment: it expired unpaid (primary
 * reservation-release path) or a delayed payment method failed. Cancelling
 * releases the reserved stock.
 */
export class CheckoutSessionCancelHandler extends TypedStripeEventHandler<CancelSessionEventType> {
  constructor() {
    super(["checkout.session.expired", "checkout.session.async_payment_failed"]);
  }

  protected async handle(
    event: Extract<Stripe.Event, { type: CancelSessionEventType }>,
  ): Promise<ResolvedEventAction> {
    const session = event.data.object;
    return {
      orderId: parseOrderId(session.metadata?.order_id, session.client_reference_id),
      action: "cancel",
    };
  }
}
