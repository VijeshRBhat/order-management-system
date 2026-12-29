"use client";

import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";

export function CartLink() {
  const { itemCount, hydrated } = useCart();
  const count = hydrated ? itemCount : 0;
  const label = count === 1 ? "Cart, 1 item" : `Cart, ${count} items`;

  return (
    <Link
      href="/cart"
      aria-label={label}
      className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2"
    >
      <span aria-hidden="true">Cart</span>
      <span
        aria-hidden="true"
        className="inline-flex min-w-6 justify-center rounded-full bg-zinc-900 px-1.5 py-0.5 text-xs font-semibold text-white"
      >
        {count}
      </span>
    </Link>
  );
}
