import "server-only";
import { CART_LIMITS } from "@/domain/cart-limits";
import type {
  AbandonOutcome,
  CartLineInput,
  OrderDetail,
  ResumeCheckoutResult,
} from "@/domain/types";
import type { SessionUser } from "@/lib/auth/session";
import {
  DomainError,
  InvalidTransitionError,
  PaymentProviderError,
  ValidationError,
} from "@/lib/errors";
import type { CatalogRepository } from "@/repositories/catalog-repository";
import type { CustomerOrderRepository } from "@/repositories/customer-order-repository";
import type { SystemOrderRepository } from "@/repositories/system-order-repository";
import type { PaymentGateway } from "@/services/payments/payment-gateway";

/** Stripe requires expires_at >= 30 minutes; the DB reservation (35 min) outlives it. */
const CHECKOUT_SESSION_TTL_MS = 31 * 60 * 1000;

export interface StartedCheckout {
  orderId: string;
  url: string;
}

/**
 * Checkout use cases: turn a cart into a reserved order plus a Stripe
 * Checkout session, and release that reservation when the customer abandons.
 *
 * `catalog` and `orders` act as the customer (RLS, auth.uid()); `systemOrders`
 * (service role) is used only for the two server-only RPCs (attach session,
 * system cancel) and only after ownership has been verified through `orders`.
 */
export class CheckoutService {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly orders: CustomerOrderRepository,
    private readonly systemOrders: SystemOrderRepository,
    private readonly gateway: PaymentGateway,
    private readonly siteUrl: string,
  ) {}

  async startCheckout(
    user: SessionUser,
    lines: readonly CartLineInput[],
  ): Promise<StartedCheckout> {
    const items = this.normalise(lines);
    const orderId = await this.createOrder(items);

    let sessionId: string | null = null;
    try {
      const order = await this.loadOwnOrder(user, orderId);
      const session = await this.gateway.createCheckoutSession({
        orderId,
        customerEmail: order.customerEmail,
        currency: order.currency,
        lines: order.items.map((item) => ({
          name: item.name,
          unitAmountMinor: item.unitPriceMinor,
          quantity: item.quantity,
        })),
        expiresAt: new Date(Date.now() + CHECKOUT_SESSION_TTL_MS),
        successUrl: this.url("/checkout/success", { order_id: orderId }),
        cancelUrl: this.url("/cart", { checkout: "cancelled", order_id: orderId }),
      });
      sessionId = session.id;

      await this.systemOrders.attachCheckoutSession(orderId, session.id);

      return { orderId, url: session.url };
    } catch (error) {
      console.error("[checkout] failed after order creation; releasing reservation", {
        orderId,
        userId: user.id,
        error,
      });
      await this.compensate(orderId, sessionId);
      throw error instanceof PaymentProviderError ? error : new PaymentProviderError();
    }
  }

  async abandonCheckout(user: SessionUser, orderId: string): Promise<AbandonOutcome> {
    const order = await this.loadOwnOrder(user, orderId);
    if (order.status !== "pending_payment") {
      return cancelledForFailedPayment(order) ? "payment_declined" : "already_closed";
    }

    if (order.stripeCheckoutSessionId) {
      const result = await this.gateway.expireCheckoutSession(order.stripeCheckoutSessionId);
      if (result === "already_complete") return "payment_in_progress";
    }

    try {
      await this.systemOrders.cancel(orderId, "Cancelled by the customer before payment", undefined, {
        customerId: user.id,
      });
    } catch (error) {
      // Lost a race with another transition (e.g. the expiry cron).
      if (error instanceof InvalidTransitionError) return "already_closed";
      throw error;
    }
    return "cancelled";
  }

  /**
   * "Try again" after a declined card: start a fresh checkout for the same
   * products and quantities. The lines come from the customer's own cancelled
   * order, and prices and stock are re-checked as for any checkout.
   */
  async retryCheckout(user: SessionUser, orderId: string): Promise<StartedCheckout> {
    const order = await this.loadOwnOrder(user, orderId);
    if (order.status !== "cancelled") {
      throw new ValidationError("This order can no longer be retried.");
    }
    return this.startCheckout(
      user,
      order.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    );
  }

  /**
   * "Pay now" for a pending order: send the customer back to its Stripe
   * session while that session can still be paid. A session that has already
   * expired releases the reservation here rather than waiting for the webhook.
   */
  async resumeCheckout(user: SessionUser, orderId: string): Promise<ResumeCheckoutResult> {
    const order = await this.loadOwnOrder(user, orderId);
    if (order.status !== "pending_payment") return { outcome: "already_closed" };

    if (order.stripeCheckoutSessionId) {
      const url = await this.gateway.getOpenCheckoutUrl(order.stripeCheckoutSessionId);
      if (url) return { outcome: "redirect", url };
    }

    const outcome = await this.abandonCheckout(user, orderId);
    if (outcome === "payment_in_progress") return { outcome };
    return { outcome: outcome === "cancelled" ? "expired" : "already_closed" };
  }

  /** Validate bounds and merge duplicate product lines (prices never come from the client). */
  private normalise(lines: readonly CartLineInput[]): CartLineInput[] {
    const merged = new Map<string, number>();
    for (const line of lines) {
      merged.set(line.productId, (merged.get(line.productId) ?? 0) + line.quantity);
    }
    const items = [...merged].map(([productId, quantity]) => ({ productId, quantity }));

    if (items.length === 0) throw new ValidationError("Your cart is empty.");
    if (items.length > CART_LIMITS.maxLines) {
      throw new ValidationError(
        `A cart can hold at most ${CART_LIMITS.maxLines} different products.`,
      );
    }
    if (
      items.some(
        (i) =>
          !Number.isInteger(i.quantity) ||
          i.quantity < 1 ||
          i.quantity > CART_LIMITS.maxQuantityPerLine,
      )
    ) {
      throw new ValidationError(
        `Quantities must be whole numbers between 1 and ${CART_LIMITS.maxQuantityPerLine}.`,
      );
    }
    return items;
  }

  private async createOrder(items: CartLineInput[]): Promise<string> {
    try {
      return await this.orders.create(items);
    } catch (error) {
      throw error instanceof DomainError ? await this.describeStockError(error) : error;
    }
  }

  /** Name the offending product in stock/availability errors so the customer knows what to fix. */
  private async describeStockError(error: DomainError): Promise<DomainError> {
    if (error.code !== "insufficient_stock" && error.code !== "product_unavailable") return error;

    const productId = error.details?.product_id;
    if (typeof productId !== "string") return error;
    const product = await this.catalog.getById(productId).catch(() => null);

    if (error.code === "product_unavailable" || !product) {
      const name = product?.name ?? "A product in your cart";
      return new DomainError(
        "product_unavailable",
        `${name} is no longer available. Please remove it from your cart.`,
        error.details,
      );
    }

    const available = typeof error.details?.available === "number" ? error.details.available : 0;
    const message =
      available === 0
        ? `${product.name} is out of stock. Please remove it from your cart.`
        : `Only ${available} of ${product.name} left. Please reduce the quantity in your cart.`;
    return new DomainError("insufficient_stock", message, error.details);
  }

  private async loadOwnOrder(user: SessionUser, orderId: string): Promise<OrderDetail> {
    const order = await this.orders.getForUser(user.id, orderId);
    if (!order) throw new DomainError("order_not_found", "Order not found.");
    return order;
  }

  /**
   * Undo a half-finished checkout: close the Stripe session (if one was
   * created) so it can never be paid, then release the reserved stock.
   * Failures are logged, not thrown — the original error is what the caller
   * reports, and the expiry cron is the backstop for anything left behind.
   */
  private async compensate(orderId: string, sessionId: string | null): Promise<void> {
    if (sessionId) {
      try {
        const result = await this.gateway.expireCheckoutSession(sessionId);
        if (result === "already_complete") {
          console.error(
            "[checkout] session completed during compensation; leaving order for webhook",
            {
              orderId,
              sessionId,
            },
          );
          return;
        }
      } catch (error) {
        console.error("[checkout] could not expire session during compensation", {
          orderId,
          sessionId,
          error,
        });
      }
    }

    try {
      await this.cancel(orderId, "Checkout could not be started; reservation released");
    } catch (error) {
      console.error("[checkout] could not cancel order during compensation", { orderId, error });
    }
  }

  private async cancel(orderId: string, note: string): Promise<void> {
    await this.systemOrders.cancel(orderId, note);
  }

  private url(path: string, query: Record<string, string>): string {
    const url = new URL(path, this.siteUrl);
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    return url.toString();
  }
}

/** True when the order's cancellation came from Stripe reporting a failed payment. */
function cancelledForFailedPayment(order: OrderDetail): boolean {
  if (order.status !== "cancelled") return false;
  const cancellation = order.history.findLast((entry) => entry.toStatus === "cancelled");
  return (
    cancellation?.source === "stripe_webhook" &&
    /payment_intent\.payment_failed|checkout\.session\.async_payment_failed/.test(cancellation.note ?? "")
  );
}
