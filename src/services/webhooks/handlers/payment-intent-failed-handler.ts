import type Stripe from "stripe";
import type { PaymentGateway } from "@/services/payments/payment-gateway";
import type { OrderLookup } from "@/repositories/system-order-repository";
import {
  parseOrderId,
  TypedStripeEventHandler,
  type ResolvedEventAction,
} from "@/services/webhooks/handlers/stripe-event-handler";

/**
 * A payment attempt failed. With Checkout a declined card does not end the
 * session (the customer may retry), so to release stock we first close the
 * session. If Stripe reports it already complete, a retry succeeded and the
 * paid webhook will land: leave the order alone. Otherwise cancel it.
 *
 * Side effect (expiring the session) is idempotent, and the processor's
 * is_stripe_event_processed fast path skips it on redelivery.
 */
export class PaymentIntentFailedHandler extends TypedStripeEventHandler<"payment_intent.payment_failed"> {
  constructor(
    private readonly orders: OrderLookup,
    private readonly gateway: PaymentGateway,
  ) {
    super(["payment_intent.payment_failed"]);
  }

  protected async handle(
    event: Stripe.PaymentIntentPaymentFailedEvent,
  ): Promise<ResolvedEventAction> {
    const orderId = parseOrderId(event.data.object.metadata.order_id);
    if (!orderId) return { orderId: null, action: "none" };

    const order = await this.orders.findById(orderId);
    if (!order || order.status !== "pending_payment") {
      return { orderId, action: "none" };
    }

    if (order.stripeCheckoutSessionId) {
      const result = await this.gateway.expireCheckoutSession(order.stripeCheckoutSessionId);
      if (result === "already_complete") {
        console.info("[stripe-webhook] payment_failed but session already complete; not cancelling", {
          eventId: event.id,
          orderId,
        });
        return { orderId, action: "none" };
      }
    }

    return { orderId, action: "cancel" };
  }
}
