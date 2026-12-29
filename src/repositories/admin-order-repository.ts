import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { ORDER_STATUSES } from "@/domain/order-status";
import type { OrderDetail, OrderSummary } from "@/domain/types";
import type {
  AdminRequestRefundResult,
  OrderStatus,
  StripeEventOutcome,
  Tables,
} from "@/lib/database.types";
import { fromPostgrestError } from "@/lib/errors";
import type { AppSupabaseClient } from "@/lib/supabase/server";

export interface StripeEventLogEntry {
  id: string;
  type: string;
  outcome: StripeEventOutcome;
  processedAt: string;
}

export interface AdminOrderDetail extends OrderDetail {
  /** Set before the Stripe refund call; from then on the order cannot be fulfilled. */
  refundRequestedAt: string | null;
  stripeEvents: StripeEventLogEntry[];
}

export interface OrderListFilters {
  status?: OrderStatus;
  /** Exact order id. Mutually exclusive with emailContains / shortId. */
  orderId?: string;
  /**
   * The 8 hex characters shown as "#xxxxxxxx" in the list. Matches orders whose
   * id starts with them, or whose email contains them (they may be either).
   */
  shortId?: string;
  /** Case-insensitive substring of the customer email. */
  emailContains?: string;
  page: number;
  pageSize: number;
}

export interface OrderListPage {
  orders: OrderSummary[];
  total: number;
}

export interface RevenueTotal {
  currency: string;
  totalMinor: number;
}

/** Statuses whose totals count as captured revenue (refunded and cancelled are excluded). */
const REVENUE_STATUSES: OrderStatus[] = ["paid", "fulfilled"];

/** Rows fetched per request when summing revenue (PostgREST caps responses at max-rows). */
const REVENUE_BATCH = 1000;

const SUMMARY_COLUMNS = "id, status, customer_email, total_minor, currency, created_at";

/** PostgREST "range not satisfiable": the requested page is past the end. */
const RANGE_NOT_SATISFIABLE = "PGRST103";

/** Escape LIKE metacharacters so user input is matched literally. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** Exactly 8 hex characters: the short order id shown in the admin list. */
export const SHORT_ID_PATTERN = /^[0-9a-f]{8}$/i;

/**
 * Admin read/write access to orders. Runs as the signed-in user; RLS lets
 * admins read every order and the admin_* RPCs re-check the role.
 */
export class AdminOrderRepository {
  constructor(private readonly client: AppSupabaseClient) {}

  async list(filters: OrderListFilters): Promise<OrderListPage> {
    const from = (filters.page - 1) * filters.pageSize;
    const { data, error, count } = await this.filtered(filters, false)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + filters.pageSize - 1);

    if (error) {
      if (this.isPastEnd(error)) return { orders: [], total: await this.count(filters) };
      throw fromPostgrestError(error, "admin orders list");
    }
    return { orders: data.map((row) => this.toSummary(row)), total: count ?? 0 };
  }

  async findById(id: string): Promise<AdminOrderDetail | null> {
    const [order, items, history, events] = await Promise.all([
      this.client.from("orders").select("*").eq("id", id).maybeSingle(),
      this.client
        .from("order_items")
        .select("product_id, sku, product_name, unit_price_minor, quantity, line_total_minor")
        .eq("order_id", id)
        .order("product_name"),
      this.client
        .from("order_status_history")
        .select("id, from_status, to_status, source, note, created_at")
        .eq("order_id", id)
        .order("created_at")
        .order("id"),
      this.client
        .from("stripe_events")
        .select("id, type, outcome, processed_at")
        .eq("order_id", id)
        .order("processed_at"),
    ]);

    if (order.error) throw fromPostgrestError(order.error, "admin order lookup");
    if (items.error) throw fromPostgrestError(items.error, "admin order items");
    if (history.error) throw fromPostgrestError(history.error, "admin order history");
    if (events.error) throw fromPostgrestError(events.error, "admin order stripe events");
    if (!order.data) return null;

    return {
      ...this.toSummary(order.data),
      userId: order.data.user_id,
      stripeCheckoutSessionId: order.data.stripe_checkout_session_id,
      stripePaymentIntentId: order.data.stripe_payment_intent_id,
      stripeRefundId: order.data.stripe_refund_id,
      refundRequestedAt: order.data.refund_requested_at,
      reservationExpiresAt: order.data.reservation_expires_at,
      items: items.data.map((row) => ({
        productId: row.product_id,
        sku: row.sku,
        name: row.product_name,
        unitPriceMinor: row.unit_price_minor,
        quantity: row.quantity,
        lineTotalMinor: row.line_total_minor,
      })),
      history: history.data.map((row) => ({
        id: row.id,
        fromStatus: row.from_status,
        toStatus: row.to_status,
        source: row.source,
        note: row.note,
        createdAt: row.created_at,
      })),
      stripeEvents: events.data.map((row) => ({
        id: row.id,
        type: row.type,
        outcome: row.outcome,
        processedAt: row.processed_at,
      })),
    };
  }

  /** Number of orders in each status (one head-only count per status). */
  async countByStatus(): Promise<Record<OrderStatus, number>> {
    const counts = await Promise.all(
      ORDER_STATUSES.map(async (status) => {
        const { count, error } = await this.client
          .from("orders")
          .select("id", { count: "exact", head: true })
          .eq("status", status);
        if (error) throw fromPostgrestError(error, "admin orders count by status");
        return [status, count ?? 0] as const;
      }),
    );
    return Object.fromEntries(counts) as Record<OrderStatus, number>;
  }

  /** Orders placed at or after `since` (ISO timestamp), in any status. */
  async countCreatedSince(since: string): Promise<number> {
    const { count, error } = await this.client
      .from("orders")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);
    if (error) throw fromPostgrestError(error, "admin orders count since");
    return count ?? 0;
  }

  /** Sum of paid and fulfilled order totals, per currency, largest first. */
  async revenueByCurrency(): Promise<RevenueTotal[]> {
    const totals = new Map<string, number>();
    for (let from = 0; ; from += REVENUE_BATCH) {
      const { data, error } = await this.client
        .from("orders")
        .select("total_minor, currency")
        .in("status", REVENUE_STATUSES)
        .order("id")
        .range(from, from + REVENUE_BATCH - 1);
      if (error) throw fromPostgrestError(error, "admin revenue");
      for (const row of data) {
        totals.set(row.currency, (totals.get(row.currency) ?? 0) + row.total_minor);
      }
      if (data.length < REVENUE_BATCH) break;
    }
    return [...totals]
      .map(([currency, totalMinor]) => ({ currency, totalMinor }))
      .sort((a, b) => b.totalMinor - a.totalMinor);
  }

  /** Transition via the state-machine RPC. Returns 'applied' or 'noop'. */
  async updateStatus(orderId: string, to: "fulfilled" | "cancelled", note: string | null): Promise<string> {
    const { data, error } = await this.client.rpc("admin_update_order_status", {
      p_order_id: orderId,
      p_to: to,
      p_note: note,
    });
    if (error) throw fromPostgrestError(error, "admin_update_order_status");
    return data;
  }

  /** Mark a refund as requested under the row lock, before Stripe is called. */
  async requestRefund(orderId: string): Promise<AdminRequestRefundResult> {
    const { data, error } = await this.client.rpc("admin_request_refund", { p_order_id: orderId });
    if (error) throw fromPostgrestError(error, "admin_request_refund");
    return data;
  }

  async recordRefundRequest(orderId: string, refundId: string): Promise<void> {
    const { error } = await this.client.rpc("admin_record_refund_request", {
      p_order_id: orderId,
      p_refund_id: refundId,
    });
    if (error) throw fromPostgrestError(error, "admin_record_refund_request");
  }

  private async count(filters: OrderListFilters): Promise<number> {
    const { count, error } = await this.filtered(filters, true);
    if (error) throw fromPostgrestError(error, "admin orders count");
    return count ?? 0;
  }

  private filtered(filters: OrderListFilters, head: boolean) {
    let query = this.client.from("orders").select(SUMMARY_COLUMNS, { count: "exact", head });
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.orderId) query = query.eq("id", filters.orderId);
    if (filters.shortId && SHORT_ID_PATTERN.test(filters.shortId)) {
      // A UUID prefix is a contiguous range, so this stays an index range scan.
      const prefix = filters.shortId.toLowerCase();
      const low = `${prefix}-0000-0000-0000-000000000000`;
      const high = `${prefix}-ffff-ffff-ffff-ffffffffffff`;
      query = query.or(`and(id.gte.${low},id.lte.${high}),customer_email.ilike.%${prefix}%`);
    }
    if (filters.emailContains) {
      query = query.ilike("customer_email", `%${escapeLike(filters.emailContains)}%`);
    }
    return query;
  }

  private isPastEnd(error: PostgrestError): boolean {
    return error.code === RANGE_NOT_SATISFIABLE;
  }

  private toSummary(
    row: Pick<
      Tables<"orders">,
      "id" | "status" | "customer_email" | "total_minor" | "currency" | "created_at"
    >,
  ): OrderSummary {
    return {
      id: row.id,
      status: row.status,
      customerEmail: row.customer_email,
      totalMinor: row.total_minor,
      currency: row.currency,
      createdAt: row.created_at,
    };
  }
}
