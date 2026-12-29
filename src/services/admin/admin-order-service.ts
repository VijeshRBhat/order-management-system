import "server-only";
import { OrderStateMachine } from "@/domain/order-status";
import { DomainError, InvalidTransitionError } from "@/lib/errors";
import type { AdminOrderDetail, AdminOrderRepository } from "@/repositories/admin-order-repository";
import type { PaymentGateway } from "@/services/payments/payment-gateway";

export type RefundRequestOutcome = "requested" | "already_requested";

/**
 * Admin order use cases. The database state machine is authoritative; the
 * checks here fail fast with a clear message and keep Stripe side effects
 * from happening for orders that cannot make the transition.
 */
export class AdminOrderService {
  constructor(
    private readonly orders: AdminOrderRepository,
    private readonly gateway: PaymentGateway,
  ) {}

  async fulfil(orderId: string, note: string | null): Promise<void> {
    const order = await this.load(orderId);
    this.assertCanMove(order, "fulfilled");
    if (order.refundRequestedAt) {
      throw new DomainError(
        "invalid_transition",
        "A refund has been requested for this order, so it can no longer be fulfilled.",
      );
    }
    await this.orders.updateStatus(orderId, "fulfilled", note);
  }

  /**
   * Cancel an unpaid order and release its stock. If a Checkout session
   * exists it is expired first so the customer can no longer pay; if Stripe
   * reports it already complete the payment is landing and the webhook will
   * mark the order paid, so cancelling would be wrong.
   */
  async cancel(orderId: string, note: string | null): Promise<void> {
    const order = await this.load(orderId);
    this.assertCanMove(order, "cancelled");

    if (order.stripeCheckoutSessionId) {
      const result = await this.gateway.expireCheckoutSession(order.stripeCheckoutSessionId);
      if (result === "already_complete") {
        throw new DomainError(
          "invalid_transition",
          "The customer has already completed payment for this order. It will be marked paid once Stripe confirms.",
        );
      }
    }

    await this.orders.updateStatus(orderId, "cancelled", note);
  }

  /**
   * Request a full refund from Stripe. The order only becomes 'refunded'
   * when the charge.refunded webhook arrives. The request is recorded in the
   * database first (blocking fulfilment), then Stripe is called, then the
   * refund id is stored; the webhook may land in between. Safe to retry: an
   * existing refund is not repeated and the gateway call is idempotent per order.
   */
  async refund(orderId: string): Promise<RefundRequestOutcome> {
    const order = await this.load(orderId);
    if (!OrderStateMachine.canRefund(order.status)) {
      throw new InvalidTransitionError({ from: order.status, to: "refunded" });
    }
    if (order.stripeRefundId) return "already_requested";
    if (!order.stripePaymentIntentId) {
      throw new DomainError(
        "invalid_transition",
        "This order has no recorded Stripe payment, so it cannot be refunded here.",
      );
    }

    if ((await this.orders.requestRefund(orderId)) === "already_refunded") return "already_requested";

    const refund = await this.gateway.refundPayment({
      orderId,
      paymentIntentId: order.stripePaymentIntentId,
    });
    await this.orders.recordRefundRequest(orderId, refund.id);
    return "requested";
  }

  private async load(orderId: string): Promise<AdminOrderDetail> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new DomainError("order_not_found", "Order not found.");
    return order;
  }

  private assertCanMove(order: AdminOrderDetail, to: "fulfilled" | "cancelled"): void {
    if (!OrderStateMachine.adminTransitionsFrom(order.status).includes(to)) {
      throw new InvalidTransitionError({ from: order.status, to });
    }
  }
}
