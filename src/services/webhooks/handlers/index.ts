import type { PaymentGateway } from "@/services/payments/payment-gateway";
import { ChargeRefundedHandler } from "@/services/webhooks/handlers/charge-refunded-handler";
import { CheckoutSessionCancelHandler } from "@/services/webhooks/handlers/checkout-session-cancel-handler";
import { CheckoutSessionPaidHandler } from "@/services/webhooks/handlers/checkout-session-paid-handler";
import type { OrderLookup } from "@/repositories/system-order-repository";
import { PaymentIntentFailedHandler } from "@/services/webhooks/handlers/payment-intent-failed-handler";
import { PaymentIntentSucceededHandler } from "@/services/webhooks/handlers/payment-intent-succeeded-handler";
import type { StripeEventHandler } from "@/services/webhooks/handlers/stripe-event-handler";

/** The Stripe event types this app subscribes to, one handler per concern. */
export function createDefaultStripeEventHandlers(
  orders: OrderLookup,
  gateway: PaymentGateway,
): StripeEventHandler[] {
  return [
    new CheckoutSessionPaidHandler(),
    new CheckoutSessionCancelHandler(),
    new PaymentIntentSucceededHandler(),
    new PaymentIntentFailedHandler(orders, gateway),
    new ChargeRefundedHandler(orders, gateway),
  ];
}
