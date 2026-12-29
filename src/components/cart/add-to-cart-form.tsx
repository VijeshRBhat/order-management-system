"use client";

import { Check, ShoppingBag, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { toast } from "sonner";
import { maxSelectableQuantity } from "@/domain/cart-limits";
import type { CartLineInput } from "@/domain/types";
import type { ActionResult } from "@/lib/action-result";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityInput } from "@/components/cart/quantity-input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Quantity selector, "Add to cart" and "Buy now". Buy now checks out just this
 * product at the chosen quantity, straight to Stripe, without touching the cart.
 * The selectable quantity is capped at the live availability minus what is
 * already in the cart; the server re-checks stock under lock at checkout, so
 * this is guidance, not enforcement.
 *
 * With `stickyBar`, a compact add-to-cart bar is pinned to the bottom of the
 * viewport on small screens once the main buttons scroll out of view.
 */
export function AddToCartForm({
  productId,
  available,
  productName,
  priceLabel,
  showBuyNow = false,
  stickyBar = false,
  signedIn = false,
  buyNow,
}: {
  productId: string;
  available: number;
  /** Shown in the confirmation toast and the sticky bar. */
  productName?: string;
  /** Formatted unit price, shown in the sticky bar. */
  priceLabel?: string;
  showBuyNow?: boolean;
  stickyBar?: boolean;
  /** Signed-out shoppers are sent to sign in first (and back here). */
  signedIn?: boolean;
  /** Server action that reserves stock and returns a Stripe Checkout URL. */
  buyNow?: (lines: CartLineInput[]) => Promise<ActionResult<{ url: string }>>;
}) {
  const cart = useCart();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState<number | null>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const [actionsVisible, setActionsVisible] = useState(true);
  const [buying, startBuying] = useTransition();

  const limit = maxSelectableQuantity(available);
  const inCart = cart.hydrated ? cart.quantityOf(productId) : 0;
  const remaining = Math.max(0, limit - inCart);
  const outOfStock = limit === 0;
  const disabled = !cart.hydrated || remaining === 0;
  const selected = Math.min(quantity, Math.max(remaining, 1));
  const allInCart = !outOfStock && inCart > 0 && remaining === 0;

  useEffect(() => {
    if (!stickyBar) return;
    const node = actionsRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      // Only show the bar once the buttons have scrolled *above* the viewport.
      setActionsVisible(entry.isIntersecting || entry.boundingClientRect.top > 0);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [stickyBar]);

  function addSelected(): boolean {
    if (disabled) return false;
    cart.add(productId, selected, limit);
    setAdded(selected);
    setQuantity(1);
    return true;
  }

  function addAndNotify() {
    const units = selected;
    if (!addSelected()) return;
    toast.success("Added to cart", {
      description: productName ? `${units} × ${productName}` : `${units} added to your cart`,
      action: { label: "View cart", onClick: () => router.push("/cart") },
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    addAndNotify();
  }

  function onBuyNow() {
    if (!buyNow) return;
    if (!signedIn) {
      router.push(`/sign-in?next=${encodeURIComponent(`/products/${productId}`)}`);
      return;
    }
    const units = Math.min(quantity, Math.max(limit, 1));
    startBuying(async () => {
      const result = await buyNow([{ productId, quantity: units }]);
      if (result.ok) {
        window.location.assign(result.data.url);
        return;
      }
      toast.error(result.error);
      router.refresh();
    });
  }

  const addLabel = outOfStock ? "Sold out" : "Add to cart";

  return (
    <>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" aria-label="Add to cart">
        <QuantityInput
          value={selected}
          onChange={setQuantity}
          max={Math.max(remaining, 1)}
          disabled={disabled}
        />
        <div ref={actionsRef} className="flex flex-col gap-3">
          <Button
            type="submit"
            disabled={disabled}
            variant={showBuyNow ? "outline" : "default"}
            className={cn(
              "h-12 w-full rounded-md text-sm font-semibold",
              showBuyNow && "border-foreground/80",
            )}
          >
            <ShoppingBag aria-hidden="true" />
            {addLabel}
          </Button>
          {showBuyNow && buyNow && !outOfStock ? (
            <Button
              type="button"
              onClick={onBuyNow}
              disabled={buying}
              aria-busy={buying || undefined}
              className="h-12 w-full rounded-md text-sm font-semibold"
            >
              <Zap aria-hidden="true" />
              {buying ? "Redirecting to checkout…" : "Buy now"}
            </Button>
          ) : null}
        </div>
        <div aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
          {added !== null ? (
            <p className="inline-flex flex-wrap items-center gap-1.5">
              <Check className="size-4 text-success" aria-hidden="true" />
              Added {added} to your cart.{" "}
              <Link
                href="/cart"
                className="rounded-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                View cart
              </Link>
            </p>
          ) : allInCart ? (
            <p>You already have all available units in your cart.</p>
          ) : inCart > 0 ? (
            <p>{inCart} already in your cart.</p>
          ) : null}
        </div>
      </form>

      {stickyBar ? (
        <div
          aria-hidden={actionsVisible || undefined}
          inert={actionsVisible || undefined}
          className={cn(
            "fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-4 py-3 shadow-[0_-4px_16px_-8px_rgb(0_0_0/0.15)] backdrop-blur transition-transform duration-200 lg:hidden",
            "pb-[max(0.75rem,env(safe-area-inset-bottom))]",
            actionsVisible ? "translate-y-full" : "translate-y-0",
          )}
        >
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              {productName ? <p className="truncate text-sm font-medium">{productName}</p> : null}
              {priceLabel ? (
                <p className="text-sm text-muted-foreground tabular-nums">{priceLabel}</p>
              ) : null}
            </div>
            <Button
              type="button"
              disabled={disabled}
              onClick={addAndNotify}
              className="h-11 shrink-0 rounded-md px-5 text-sm font-semibold"
            >
              <ShoppingBag aria-hidden="true" />
              {allInCart ? "All in cart" : addLabel}
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
