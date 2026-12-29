"use client";

import { useEffect } from "react";
import { useCart } from "@/components/cart/cart-provider";

const CLEARED_KEY_PREFIX = "oms.cart.cleared.";

/**
 * Once an order is confirmed paid, removes that order's products from the
 * cart, leaving anything else the customer has added since (e.g. when an older
 * order was paid via "Pay now"). Runs once per order per browser session, so
 * revisiting the confirmation page later does not strip items re-added since.
 * Renders nothing.
 */
export function ClearCart({ orderId, productIds }: { orderId: string; productIds: readonly string[] }) {
  const { hydrated, removeProducts } = useCart();
  useEffect(() => {
    if (!hydrated) return;
    const key = `${CLEARED_KEY_PREFIX}${orderId}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Storage unavailable: still clear, at worst once per visit.
    }
    removeProducts(productIds);
  }, [hydrated, orderId, productIds, removeProducts]);
  return null;
}
