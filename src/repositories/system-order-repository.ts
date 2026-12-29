import "server-only";
import type { OrderStatus } from "@/lib/database.types";
import { fromPostgrestError } from "@/lib/errors";
import type { AppSupabaseClient } from "@/lib/supabase/server";

/** The slice of an order that system processes (webhook, cron) need. */
export interface SystemOrderRef {
  id: string;
  status: OrderStatus;
  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;
}

/** Read-only order lookups used by the Stripe webhook handlers. */
export interface OrderLookup {
  findById(orderId: string): Promise<SystemOrderRef | null>;
  findByPaymentIntentId(paymentIntentId: string): Promise<SystemOrderRef | null>;
}

/** `cancelled`: the reservation was released; `noop`: the order was already cancelled. */
export type SystemCancelResult = "cancelled" | "noop";

const REF_COLUMNS = "id, status, stripe_checkout_session_id, stripe_payment_intent_id";

/**
 * Order access for trusted server processes without a user session (Stripe
 * webhook, checkout session attach/compensation, expiry cron). Must be given
 * the service-role client; callers verify ownership themselves where relevant.
 */
export class SystemOrderRepository implements OrderLookup {
  constructor(private readonly serviceClient: AppSupabaseClient) {}

  findById(orderId: string): Promise<SystemOrderRef | null> {
    return this.findOne("id", orderId);
  }

  findByPaymentIntentId(paymentIntentId: string): Promise<SystemOrderRef | null> {
    return this.findOne("stripe_payment_intent_id", paymentIntentId);
  }

  /**
   * Pending orders whose reservation window ended before `now`: never-checked
   * ones first (oldest expiry first), then the least recently deferred.
   */
  async findExpiredPending(now: Date, limit: number): Promise<SystemOrderRef[]> {
    const { data, error } = await this.serviceClient
      .from("orders")
      .select(REF_COLUMNS)
      .eq("status", "pending_payment")
      .lt("reservation_expires_at", now.toISOString())
      .order("expiry_checked_at", { ascending: true, nullsFirst: true })
      .order("reservation_expires_at", { ascending: true })
      .limit(limit);
    if (error) throw fromPostgrestError(error, "systemOrders.findExpiredPending");
    return data.map(toRef);
  }

  async attachCheckoutSession(orderId: string, sessionId: string): Promise<void> {
    const { error } = await this.serviceClient.rpc("attach_checkout_session", {
      p_order_id: orderId,
      p_session_id: sessionId,
    });
    if (error) throw fromPostgrestError(error, "systemOrders.attachCheckoutSession");
  }

  /**
   * Cancel a pending order and release its stock. Throws InvalidTransitionError if it is no longer pending.
   * Pass the PaymentIntent when its payment was refunded, so a late paid webhook is not refunded again.
   * `cancelledBy` records a customer cancelling their own order (ownership must already be verified);
   * omitted, the change is recorded as a system action.
   */
  async cancel(
    orderId: string,
    note: string,
    refundedPaymentIntentId?: string,
    cancelledBy?: { customerId: string },
  ): Promise<SystemCancelResult> {
    const { data, error } = await this.serviceClient.rpc("cancel_order_system", {
      p_order_id: orderId,
      p_note: note,
      p_payment_intent_id: refundedPaymentIntentId ?? null,
      ...(cancelledBy ? { p_source: "customer" as const, p_actor: cancelledBy.customerId } : {}),
    });
    if (error) throw fromPostgrestError(error, "systemOrders.cancel");
    return data === "noop" ? "noop" : "cancelled";
  }

  /** Move orders the expiry cron had to leave pending to the back of its next scan. */
  async deferExpiryCheck(orderIds: string[]): Promise<void> {
    const { error } = await this.serviceClient.rpc("defer_expiry_check", { p_order_ids: orderIds });
    if (error) throw fromPostgrestError(error, "systemOrders.deferExpiryCheck");
  }

  private async findOne(
    column: "id" | "stripe_payment_intent_id",
    value: string,
  ): Promise<SystemOrderRef | null> {
    const { data, error } = await this.serviceClient
      .from("orders")
      .select(REF_COLUMNS)
      .eq(column, value)
      .maybeSingle();
    if (error) throw fromPostgrestError(error, `systemOrders.findBy(${column})`);
    return data ? toRef(data) : null;
  }
}

function toRef(row: {
  id: string;
  status: OrderStatus;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
}): SystemOrderRef {
  return {
    id: row.id,
    status: row.status,
    stripeCheckoutSessionId: row.stripe_checkout_session_id,
    stripePaymentIntentId: row.stripe_payment_intent_id,
  };
}
