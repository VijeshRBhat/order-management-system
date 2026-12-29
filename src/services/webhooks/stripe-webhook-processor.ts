import "server-only";
import type Stripe from "stripe";
import type { ApplyStripeEventResult, StripeEventAction } from "@/lib/database.types";
import type { PaymentGateway } from "@/services/payments/payment-gateway";
import type { StripeEventRepository } from "@/repositories/stripe-event-repository";
import type { OrderLookup } from "@/repositories/system-order-repository";
import type {
  ResolvedEventAction,
  StripeEventHandler,
} from "@/services/webhooks/handlers/stripe-event-handler";

export interface WebhookProcessingResult {
  outcome: ApplyStripeEventResult;
  orderId: string | null;
  action: StripeEventAction | null;
}

/**
 * Applies verified Stripe events to orders.
 *
 * Flow per event:
 *  1. Fast path: if the event id is already in stripe_events, return
 *     'duplicate' without calling a handler, so Stripe-side side effects
 *     (e.g. expiring a session) are not repeated on redelivery.
 *  2. The registered handler resolves the event into an order action.
 *  3. apply_stripe_event records the event id and transitions the order in
 *     one transaction. It is the authoritative idempotency guard: concurrent
 *     duplicate deliveries serialise on the primary key there.
 *
 * Event types without a handler return 'ignored' with no DB write. The Stripe
 * endpoint should subscribe only to handled types; recording unrelated events
 * would just grow stripe_events.
 */
export class StripeWebhookProcessor {
  private readonly handlers: ReadonlyMap<Stripe.Event.Type, StripeEventHandler>;

  constructor(
    private readonly events: StripeEventRepository,
    private readonly gateway: PaymentGateway,
    handlers: readonly StripeEventHandler[],
    private readonly orders: OrderLookup,
  ) {
    const registry = new Map<Stripe.Event.Type, StripeEventHandler>();
    for (const handler of handlers) {
      for (const type of handler.eventTypes) {
        if (registry.has(type)) {
          throw new Error(`Duplicate Stripe event handler registered for ${type}`);
        }
        registry.set(type, handler);
      }
    }
    this.handlers = registry;
  }

  async process(event: Stripe.Event): Promise<WebhookProcessingResult> {
    const handler = this.handlers.get(event.type);
    if (!handler) {
      return { outcome: "ignored", orderId: null, action: null };
    }

    if (await this.events.isProcessed(event.id)) {
      return this.handleRedelivery(event, handler);
    }

    const resolved = await handler.resolve(event);
    const outcome = await this.events.apply({
      eventId: event.id,
      eventType: event.type,
      orderId: resolved.orderId,
      action: resolved.action,
      paymentIntentId: resolved.paymentIntentId,
      amountMinor: resolved.amountMinor,
      currency: resolved.currency,
    });

    if (outcome === "conflict") {
      await this.onConflict(event, resolved);
    }

    return { outcome, orderId: resolved.orderId, action: resolved.action };
  }

  /**
   * A redelivered event is normally a no-op. The exception is a recorded
   * 'conflict' on a payment: the order transition is committed before the
   * compensating refund is attempted, so if the refund failed (and we
   * returned 500) Stripe's retry must re-attempt it. Refunds are idempotent
   * per order and payment, so repeating this is safe.
   */
  private async handleRedelivery(
    event: Stripe.Event,
    handler: StripeEventHandler,
  ): Promise<WebhookProcessingResult> {
    if ((await this.events.recordedOutcome(event.id)) !== "conflict") {
      return { outcome: "duplicate", orderId: null, action: null };
    }

    const resolved = await handler.resolve(event);
    await this.onConflict(event, resolved);
    return { outcome: "duplicate", orderId: resolved.orderId, action: resolved.action };
  }

  /**
   * A conflicting mark_paid means money was captured for an order we will
   * not fulfil (it was already cancelled and its stock released, or the
   * amount/currency does not match the order, in which case
   * apply_stripe_event has cancelled the pending order). We refund it
   * automatically so a customer is never charged for an order that cannot
   * be fulfilled.
   *
   * A late "paid" signal for the payment already recorded on the order (for
   * example payment_intent.succeeded arriving after the order was fulfilled
   * or refunded) is also a conflict in SQL, but it is the same payment, so it
   * must not be refunded.
   */
  private async onConflict(event: Stripe.Event, resolved: ResolvedEventAction): Promise<void> {
    const context = { eventId: event.id, type: event.type, orderId: resolved.orderId };

    if (resolved.action !== "mark_paid" || !resolved.orderId) {
      console.warn("[stripe-webhook] event conflicts with current order state", {
        ...context,
        action: resolved.action,
      });
      return;
    }

    if (!resolved.paymentIntentId) {
      console.error(
        "[stripe-webhook] conflicting payment has no PaymentIntent id; manual refund review required",
        context,
      );
      return;
    }

    const order = await this.orders.findById(resolved.orderId);
    if (order?.stripePaymentIntentId === resolved.paymentIntentId) {
      console.info("[stripe-webhook] late paid signal for the payment already on the order", {
        ...context,
        status: order.status,
      });
      return;
    }

    console.error("[stripe-webhook] payment conflicts with order; refunding automatically", {
      ...context,
      orderStatus: order?.status,
      paymentIntentId: resolved.paymentIntentId,
      amountMinor: resolved.amountMinor,
      currency: resolved.currency,
    });

    const refund = await this.gateway.refundPayment({
      orderId: resolved.orderId,
      paymentIntentId: resolved.paymentIntentId,
    });

    console.info("[stripe-webhook] automatic refund created", { ...context, refundId: refund.id });
  }
}
