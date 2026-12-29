"use client";

import { AlertTriangle, LogIn, RotateCw, ShieldCheck, ShoppingBag } from "lucide-react";
import Link from "next/link";
import type { StorefrontProduct } from "@/domain/types";
import type { CartActions } from "@/components/cart/cart-actions";
import { CartLineItem } from "@/components/cart/cart-line-item";
import { CheckoutButton } from "@/components/cart/checkout-button";
import { useCart } from "@/components/cart/cart-provider";
import { summarizeCart, useCartCatalog } from "@/components/cart/use-cart-catalog";
import { Price } from "@/components/storefront/price";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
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
        <span className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <ShoppingBag className="size-6" aria-hidden="true" />
        </span>
        <div>
          <p className="font-medium">Your cart is empty</p>
          <p className="mt-1 text-sm text-muted-foreground">Add something you like to get started.</p>
        </div>
        <SheetClose asChild>
          <Button asChild className="h-11 rounded-md px-6">
            <Link href="/products">Shop all products</Link>
          </Button>
        </SheetClose>
      </div>
    );
  }

  if (!cart.hydrated || state.status === "loading") {
    return (
      <div className="flex flex-col divide-y px-5">
        <p role="status" className="sr-only">
          Loading your cart…
        </p>
        {Array.from({ length: Math.min(Math.max(cart.lines.length, 1), 3) }, (_, i) => (
          <div key={i} className="flex gap-4 py-4" aria-hidden="true">
            <Skeleton className="size-20 rounded-md" />
            <div className="flex flex-1 flex-col gap-2 py-1">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="mt-auto h-10 w-32 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col items-start gap-3 px-5">
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.message}
        </p>
        <Button type="button" variant="outline" onClick={reload} className="h-10 rounded-md">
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
        <ul className="flex flex-col divide-y px-5" aria-label="Cart items">
          {rows.map((row) => (
            <li key={row.line.productId}>
              <CartLineItem
                row={row}
                compact
                wrapLink={(link) => <SheetClose asChild>{link}</SheetClose>}
              />
            </li>
          ))}
        </ul>
      </ScrollArea>
      <SheetFooter className="gap-3 border-t px-5 py-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm font-medium">Subtotal</span>
          <Price amountMinor={subtotal} currency={currency} className="text-lg font-semibold" />
        </div>
        <p className="text-xs text-muted-foreground">
          No tax or shipping is charged in this demo. Prices and stock are confirmed at checkout.
        </p>
        {hasProblems ? (
          <p role="status" className="text-xs font-medium text-destructive">
            Some items need attention before you can check out.
          </p>
        ) : null}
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
              <Button asChild className="h-12 w-full rounded-md font-semibold">
                <Link href="/sign-in?next=/cart">
                  <LogIn aria-hidden="true" />
                  Sign in to check out
                </Link>
              </Button>
            </SheetClose>
          )}
          <SheetClose asChild>
            <Button asChild variant="outline" className="h-11 w-full rounded-md">
              <Link href="/cart">View cart</Link>
            </Button>
          </SheetClose>
        </div>
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          Secure payment by Stripe (test mode)
        </p>
      </SheetFooter>
    </>
  );
}
