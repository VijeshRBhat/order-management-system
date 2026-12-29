"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { maxSelectableQuantity } from "@/domain/cart-limits";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityInput } from "@/components/cart/quantity-input";

/**
 * Quantity selector + "Add to cart". The selectable quantity is capped at the
 * live availability minus what is already in the cart; the server re-checks
 * stock under lock at checkout, so this is guidance, not enforcement.
 */
export function AddToCartForm({ productId, available }: { productId: string; available: number }) {
  const cart = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState<number | null>(null);

  const limit = maxSelectableQuantity(available);
  const inCart = cart.hydrated ? cart.quantityOf(productId) : 0;
  const remaining = Math.max(0, limit - inCart);
  const outOfStock = limit === 0;
  const disabled = !cart.hydrated || remaining === 0;
  const selected = Math.min(quantity, Math.max(remaining, 1));

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    cart.add(productId, selected, limit);
    setAdded(selected);
    setQuantity(1);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3" aria-label="Add to cart">
      <QuantityInput
        value={selected}
        onChange={setQuantity}
        max={Math.max(remaining, 1)}
        disabled={disabled}
      />
      <button
        type="submit"
        disabled={disabled}
        className="inline-flex h-10 items-center justify-center rounded-md bg-zinc-900 px-4 text-sm font-semibold text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2"
      >
        {outOfStock ? "Out of stock" : "Add to cart"}
      </button>
      <div aria-live="polite" className="text-sm text-zinc-700">
        {added !== null ? (
          <p>
            Added {added} to your cart.{" "}
            <Link
              href="/cart"
              className="font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
            >
              View cart
            </Link>
          </p>
        ) : !outOfStock && inCart > 0 && remaining === 0 ? (
          <p>You already have all available units in your cart.</p>
        ) : inCart > 0 ? (
          <p>{inCart} already in your cart.</p>
        ) : null}
      </div>
    </form>
  );
}
