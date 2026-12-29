import type { CartLineInput, OrderDetail, OrderLine, OrderSummary, StatusHistoryEntry } from "@/domain/types";
import type { Database } from "@/lib/database.types";
import { DomainError, fromPostgrestError } from "@/lib/errors";
import type { AppSupabaseClient } from "@/lib/supabase/server";

type Tables = Database["public"]["Tables"];
type OrderRow = Tables["orders"]["Row"];
type OrderItemRow = Pick<
  Tables["order_items"]["Row"],
  "product_id" | "sku" | "product_name" | "unit_price_minor" | "quantity" | "line_total_minor"
>;
type HistoryRow = Pick<
  Tables["order_status_history"]["Row"],
  "id" | "from_status" | "to_status" | "source" | "note" | "created_at"
>;

const SUMMARY_COLUMNS = "id, status, customer_email, total_minor, currency, created_at";
const DETAIL_COLUMNS = `
  id, user_id, status, customer_email, total_minor, currency, created_at,
  stripe_checkout_session_id, stripe_payment_intent_id, stripe_refund_id, reservation_expires_at,
  order_items ( product_id, sku, product_name, unit_price_minor, quantity, line_total_minor ),
  order_status_history ( id, from_status, to_status, source, note, created_at )
`;

/**
 * A customer's own orders. Must be given the user-scoped (RLS) client; the
 * explicit user_id filter is defence in depth so an admin browsing their own
 * "My orders" never sees other customers' orders.
 */
export class CustomerOrderRepository {
  constructor(private readonly client: AppSupabaseClient) {}

  /** Reserve stock and create a pending order for the signed-in user (create_order RPC). Returns the order id. */
  async create(items: readonly CartLineInput[]): Promise<string> {
    const { data, error } = await this.client.rpc("create_order", {
      p_items: items.map((i) => ({ product_id: i.productId, quantity: i.quantity })),
    });
    if (error) throw fromPostgrestError(error, "customerOrders.create");

    const created = data?.[0];
    if (!created) throw new DomainError("unexpected", "Something went wrong. Please try again.");
    return created.order_id;
  }

  async listForUser(userId: string): Promise<OrderSummary[]> {
    const { data, error } = await this.client
      .from("orders")
      .select(SUMMARY_COLUMNS)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw fromPostgrestError(error, "customerOrders.listForUser");
    return data.map(toSummary);
  }

  async getForUser(userId: string, orderId: string): Promise<OrderDetail | null> {
    const { data, error } = await this.client
      .from("orders")
      .select(DETAIL_COLUMNS)
      .eq("id", orderId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw fromPostgrestError(error, "customerOrders.getForUser");
    return data ? toDetail(data) : null;
  }
}

type SummaryRow = Pick<
  OrderRow,
  "id" | "status" | "customer_email" | "total_minor" | "currency" | "created_at"
>;

type DetailRow = SummaryRow &
  Pick<
    OrderRow,
    | "user_id"
    | "stripe_checkout_session_id"
    | "stripe_payment_intent_id"
    | "stripe_refund_id"
    | "reservation_expires_at"
  > & {
    order_items: OrderItemRow[];
    order_status_history: HistoryRow[];
  };

function toSummary(row: SummaryRow): OrderSummary {
  return {
    id: row.id,
    status: row.status,
    customerEmail: row.customer_email,
    totalMinor: row.total_minor,
    currency: row.currency,
    createdAt: row.created_at,
  };
}

function toDetail(row: DetailRow): OrderDetail {
  return {
    ...toSummary(row),
    userId: row.user_id,
    stripeCheckoutSessionId: row.stripe_checkout_session_id,
    stripePaymentIntentId: row.stripe_payment_intent_id,
    stripeRefundId: row.stripe_refund_id,
    reservationExpiresAt: row.reservation_expires_at,
    items: row.order_items.map(toLine).sort((a, b) => a.name.localeCompare(b.name)),
    history: row.order_status_history
      .map(toHistoryEntry)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id),
  };
}

function toLine(row: OrderItemRow): OrderLine {
  return {
    productId: row.product_id,
    sku: row.sku,
    name: row.product_name,
    unitPriceMinor: row.unit_price_minor,
    quantity: row.quantity,
    lineTotalMinor: row.line_total_minor,
  };
}

function toHistoryEntry(row: HistoryRow): StatusHistoryEntry {
  return {
    id: row.id,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    source: row.source,
    note: row.note,
    createdAt: row.created_at,
  };
}
