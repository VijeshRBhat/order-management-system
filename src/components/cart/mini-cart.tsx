"use client";

import { AlertTriangle, ArrowRight, LogIn, RotateCw, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { formatMoney } from "@/domain/money";
import type { StorefrontProduct } from "@/domain/types";
import type { CartActions } from "@/components/cart/cart-actions";
import { CheckoutButton } from "@/components/cart/checkout-button";
import { useCart } from "@/components/cart/cart-provider";
import { problemMessage, summarizeCart, useCartCatalog } from "@/components/cart/use-cart-catalog";
import { ProductImage } from "@/components/products/product-image";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { SheetClose, SheetFooter } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";

export type MiniCartActions = Pick<CartActions, "loadProducts" | "startCheckout">;

/**
 * Body of the header's cart sheet. Live prices and stock are loaded only
 * while the sheet is open; checkout itself re-validates everything server-side.
 */
export function MiniCart({
  open,
  signedIn,
  actions,
}: {
  open: boolean;
  signedIn: boolean;
  actions: MiniCartActions;
}) {
  const cart = useCart();
  const { state, reload } = useCartCatalog(
    cart.lines.map((l) => l.productId),
    cart.hydrated && open,
    actions.loadProducts,
  );

  if (cart.hydrated && cart.lines.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
          <ShoppingBag className="size-6" aria-hidden="true" />
        </div>
        <div>
          <p className="font-medium">Your cart is empty.</p>
          <p className="mt-1 text-sm text-muted-foreground">Find something you love.</p>
        </div>
        <SheetClose asChild>
          <Button asChild className="rounded-full px-5">
            <Link href="/">
              Browse products
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </SheetClose>
      </div>
    );
  }

  if (!cart.hydrated || state.status === "loading") {
    return (
      <div className="flex flex-col gap-4 px-4">
        <p role="status" className="sr-only">
          Loading your cart…
        </p>
        {Array.from({ length: Math.min(Math.max(cart.lines.length, 1), 3) }, (_, i) => (
          <div key={i} className="flex gap-3" aria-hidden="true">
            <Skeleton className="size-16 rounded-xl" />
            <div className="flex flex-1 flex-col gap-2 py-1">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col items-start gap-3 px-4">
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={reload} className="rounded-full">
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  const products: ReadonlyMap<string, StorefrontProduct> = state.products;
  const { rows, hasProblems, currency, subtotal } = summarizeCart(cart.lines, products);

  return (
    <>
      <ScrollArea className="min-h-0 flex-1">
        <ul className="flex flex-col gap-1 px-2" aria-label="Cart items">
          {rows.map(({ line, product, problem }) => {
            const name = product?.name ?? "Unavailable product";
            return (
              <li
                key={line.productId}
                className="flex gap-3 rounded-xl p-2 transition-colors hover:bg-muted/60"
              >
                <div className="w-16 shrink-0">
                  <ProductImage src={product?.imageUrl ?? null} alt={name} sizes="64px" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  {product ? (
                    <SheetClose asChild>
                      <Link
                        href={`/products/${product.id}`}
                        className="truncate rounded-sm text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {name}
                      </Link>
                    </SheetClose>
                  ) : (
                    <span className="text-sm font-medium text-muted-foreground">{name}</span>
                  )}
                  <span className="text-xs text-muted-foreground">Qty {line.quantity}</span>
                  {problem ? (
                    <span className="text-xs font-medium text-destructive">
                      {problemMessage(problem, product)}
                    </span>
                  ) : null}
                </div>
                {product ? (
                  <span className="shrink-0 text-sm font-medium tabular-nums">
                    {formatMoney(product.priceMinor * line.quantity, product.currency)}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </ScrollArea>
      <SheetFooter className="gap-3 border-t bg-muted/30">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">Subtotal</span>
          <span className="text-lg font-semibold tabular-nums">{formatMoney(subtotal, currency)}</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Free shipping. Prices and stock are confirmed when you check out.
        </p>
        {hasProblems ? (
          <p className="text-xs font-medium text-destructive">
            Some items need attention. Review them in your cart.
          </p>
        ) : null}
        <Separator />
        <div className="flex flex-col gap-2">
          {signedIn ? (
            <CheckoutButton
              lines={cart.lines}
              disabled={hasProblems}
              onStockError={reload}
              startCheckout={actions.startCheckout}
            />
          ) : (
            <SheetClose asChild>
              <Button asChild className="h-11 w-full rounded-xl font-semibold">
                <Link href="/sign-in?next=/cart">
                  <LogIn aria-hidden="true" />
                  Sign in to check out
                </Link>
              </Button>
            </SheetClose>
          )}
          <SheetClose asChild>
            <Button asChild variant="outline" className="h-11 w-full rounded-xl">
              <Link href="/cart">View cart</Link>
            </Button>
          </SheetClose>
        </div>
      </SheetFooter>
    </>
  );
}
