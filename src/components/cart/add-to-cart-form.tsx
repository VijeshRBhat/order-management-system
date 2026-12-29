"use client";

import { Check, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { maxSelectableQuantity } from "@/domain/cart-limits";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityInput } from "@/components/cart/quantity-input";
import { Button } from "@/components/ui/button";

/**
 * Quantity selector + "Add to cart". The selectable quantity is capped at the
 * live availability minus what is already in the cart; the server re-checks
 * stock under lock at checkout, so this is guidance, not enforcement.
 */
export function AddToCartForm({
  productId,
  available,
  productName,
}: {
  productId: string;
  available: number;
  /** Shown in the confirmation toast. */
  productName?: string;
}) {
  const cart = useCart();
  const router = useRouter();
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
    toast.success("Added to cart", {
      description: productName ? `${selected} × ${productName}` : `${selected} added to your cart`,
      action: { label: "View cart", onClick: () => router.push("/cart") },
    });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col" aria-label="Add to cart">
      <div className="flex flex-wrap items-end gap-3">
        <QuantityInput
          value={selected}
          onChange={setQuantity}
          max={Math.max(remaining, 1)}
          disabled={disabled}
        />
        <Button
          type="submit"
          disabled={disabled}
          className="h-11 min-w-44 flex-1 rounded-full px-6 text-sm font-semibold shadow-soft transition-all hover:shadow-lift sm:flex-none"
        >
          <ShoppingBag aria-hidden="true" />
          {outOfStock ? "Out of stock" : "Add to cart"}
        </Button>
      </div>
      <div aria-live="polite" className="mt-3 text-sm text-muted-foreground empty:mt-0">
        {added !== null ? (
          <p className="inline-flex flex-wrap items-center gap-1.5 animate-fade-up">
            <Check className="size-4 text-success" aria-hidden="true" />
            Added {added} to your cart.{" "}
            <Link
              href="/cart"
              className="rounded-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
