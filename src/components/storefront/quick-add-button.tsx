"use client";

import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useCart } from "@/components/cart/cart-provider";
import { maxSelectableQuantity } from "@/domain/cart-limits";
import { cn } from "@/lib/utils";

interface QuickAddButtonProps {
  productId: string;
  productName: string;
  available: number;
  className?: string;
}

/**
 * Adds one unit to the cart from a product card. Respects the same cap as the
 * product page (live availability, per-line maximum, minus what is already in
 * the cart). The server re-checks stock at checkout; this is guidance only.
 */
export function QuickAddButton({ productId, productName, available, className }: QuickAddButtonProps) {
  const cart = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const limit = maxSelectableQuantity(available);
  const inCart = cart.hydrated ? cart.quantityOf(productId) : 0;
  const atLimit = limit > 0 && inCart >= limit;
  const disabled = !cart.hydrated || limit === 0 || atLimit;

  const label = limit === 0 ? "Sold out" : atLimit ? "All in cart" : justAdded ? "Added" : "Quick add";

  function onClick() {
    if (disabled) return;
    cart.add(productId, 1, limit);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
    toast.success("Added to cart", { description: `1 × ${productName}` });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={limit === 0 ? `${productName} is sold out` : atLimit ? `All available ${productName} are in your cart` : `Add one ${productName} to cart`}
      className={cn(
        "inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-background/95 px-4 text-sm font-medium text-foreground shadow-soft ring-1 ring-foreground/10 backdrop-blur transition-[background-color,opacity,translate] duration-200",
        "hover:bg-foreground hover:text-background focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none",
        "disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:bg-background/95 disabled:hover:text-foreground",
        className,
      )}
    >
      {justAdded ? <Check aria-hidden="true" className="size-4" /> : limit > 0 && !atLimit ? <Plus aria-hidden="true" className="size-4" /> : null}
      <span aria-hidden="true">{label}</span>
    </button>
  );
}
