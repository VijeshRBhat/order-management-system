"use client";

import { useEffect } from "react";
import { useCart } from "@/components/cart/cart-provider";

/** Empties the cart once the order is confirmed paid. Renders nothing. */
export function ClearCart() {
  const { hydrated, clear } = useCart();
  useEffect(() => {
    if (hydrated) clear();
  }, [hydrated, clear]);
  return null;
}
