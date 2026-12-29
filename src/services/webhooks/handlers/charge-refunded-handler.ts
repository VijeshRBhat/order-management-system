import type Stripe from "stripe";
import type { OrderLookup } from "@/repositories/system-order-repository";
import type { PaymentGateway } from "@/services/payments/payment-gateway";
import {
  expandableId,
  NO_ACTION,
  parseOrderId,
  TypedStripeEventHandler,
  type ResolvedEventAction,
} from "@/services/webhooks/handlers/stripe-event-handler";

/**
 * Stripe confirms a refund. Only a full refund (charge.refunded === true)
 * changes the order; partial refunds are recorded but ignored.
 *
 * The order is normally found by the PaymentIntent stored when it was marked
 * paid. If the refund is processed before the paid event (e.g. a dashboard
 * refund while our endpoint was failing), no order carries the PaymentIntent
 * yet, so the order id is read from the PaymentIntent metadata instead and
 * apply_stripe_event cancels the still-pending order.
 */
export class ChargeRefundedHandler extends TypedStripeEventHandler<"charge.refunded"> {
  constructor(
    private readonly orders: OrderLookup,
    private readonly gateway: PaymentGateway,
  ) {
    super(["charge.refunded"]);
  }

  protected async handle(event: Stripe.ChargeRefundedEvent): Promise<ResolvedEventAction> {
    const charge = event.data.object;
    const paymentIntentId = expandableId(charge.payment_intent);
    if (!paymentIntentId) return NO_ACTION;

    const orderId = await this.resolveOrderId(paymentIntentId);
    if (!orderId) return NO_ACTION;

    return {
      orderId,
      action: charge.refunded ? "mark_refunded" : "none",
      paymentIntentId,
    };
  }

  private async resolveOrderId(paymentIntentId: string): Promise<string | null> {
    const order = await this.orders.findByPaymentIntentId(paymentIntentId);
    if (order) return order.id;
    return parseOrderId(await this.gateway.getPaymentIntentOrderId(paymentIntentId));
  }
}
