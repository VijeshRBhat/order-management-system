import type { OrderStatus, StatusChangeSource } from "@/lib/database.types";

/** A storefront category (public.categories). */
export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

/** Read model shown on the storefront (from get_storefront_products). */
export interface StorefrontProduct {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceMinor: number;
  currency: string;
  imageUrl: string | null;
  available: number;
  /** Null when the product has not been filed under a category. */
  category: { slug: string; name: string } | null;
}

export interface OrderLine {
  productId: string;
  sku: string;
  name: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
}

export interface StatusHistoryEntry {
  id: number;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  source: StatusChangeSource;
  note: string | null;
  createdAt: string;
}

export interface OrderSummary {
  id: string;
  status: OrderStatus;
  customerEmail: string;
  totalMinor: number;
  currency: string;
  createdAt: string;
}

export interface OrderDetail extends OrderSummary {
  userId: string;
  items: OrderLine[];
  history: StatusHistoryEntry[];
  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;
  stripeRefundId: string | null;
  reservationExpiresAt: string;
}

/** A cart line as submitted by the client: ids and quantities only, never prices. */
export interface CartLineInput {
  productId: string;
  quantity: number;
}

/**
 * - cancelled: the reservation was released.
 * - already_closed: the order is no longer pending (paid, cancelled, ...); nothing to do.
 * - payment_in_progress: Stripe already completed the session; the webhook will mark it paid.
 * - payment_declined: the order was already cancelled because Stripe reported a failed payment.
 */
export type AbandonOutcome = "cancelled" | "already_closed" | "payment_in_progress" | "payment_declined";

/** Result of "Pay now" on a pending order: back to its Stripe session, or why not. */
export type ResumeCheckoutResult =
  | { outcome: "redirect"; url: string }
  | { outcome: "expired" | "already_closed" | "payment_in_progress" };
