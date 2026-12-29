import type { OrderStatus } from "@/lib/database.types";

export const ORDER_STATUSES: readonly OrderStatus[] = [
  "pending_payment",
  "paid",
  "fulfilled",
  "cancelled",
  "refunded",
] as const;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Pending payment",
  paid: "Paid",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

/**
 * Order lifecycle. The authoritative copy is public.order_transition_allowed()
 * in the database, which rejects invalid transitions server-side; this class
 * mirrors it so the UI only offers actions that can succeed.
 */
export class OrderStateMachine {
  private static readonly transitions: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
    pending_payment: ["paid", "cancelled"],
    paid: ["fulfilled", "refunded"],
    fulfilled: [],
    cancelled: [],
    refunded: [],
  };

  /** Statuses an admin may set directly; paid/refunded come only from Stripe webhooks. */
  private static readonly adminSettable: ReadonlySet<OrderStatus> = new Set([
    "fulfilled",
    "cancelled",
  ]);

  static canTransition(from: OrderStatus, to: OrderStatus): boolean {
    return this.transitions[from].includes(to);
  }

  static adminTransitionsFrom(from: OrderStatus): OrderStatus[] {
    return this.transitions[from].filter((to) => this.adminSettable.has(to));
  }

  static canRefund(status: OrderStatus): boolean {
    return this.canTransition(status, "refunded");
  }

  static isTerminal(status: OrderStatus): boolean {
    return this.transitions[status].length === 0;
  }
}
