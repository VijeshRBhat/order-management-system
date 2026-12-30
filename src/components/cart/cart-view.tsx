"use client";

import { AlertTriangle, LogIn, RotateCw, ShieldCheck, ShoppingBag } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import type { StorefrontProduct } from "@/domain/types";
import { AbandonCheckoutNotice } from "@/components/cart/abandon-checkout-notice";
import type { CartActions } from "@/components/cart/cart-actions";
import { CartLineItem } from "@/components/cart/cart-line-item";
import { CheckoutButton } from "@/components/cart/checkout-button";
import { useCart } from "@/components/cart/cart-provider";
import { summarizeCart, useCartCatalog } from "@/components/cart/use-cart-catalog";
import { Price } from "@/components/storefront/price";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const EASE = [0.22, 1, 0.36, 1] as const;

function Shell({ notice, children }: { notice: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6">
      {notice}
      {children}
    </div>
  );
}

function CartSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]" aria-hidden="true">
      <div className="flex flex-col divide-y border-y">
        {[0, 1].map((i) => (
          <div key={i} className="flex gap-4 py-6">
            <Skeleton className="size-24 shrink-0 rounded-md sm:size-32" />
            <div className="flex flex-1 flex-col gap-2 py-1">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/4" />
              <Skeleton className="mt-auto h-10 w-32 rounded-md" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-80 rounded-lg" />
    </div>
  );
}

function EmptyCart() {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed px-6 py-16 text-center sm:py-24">
      <span className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <ShoppingBag className="size-6" aria-hidden="true" />
      </span>
      <h2 className="mt-6 text-xl font-semibold tracking-tight">Your cart is empty</h2>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">
        Browse the catalogue and add something you like. Your cart is saved in this browser.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button asChild className="h-11 rounded-md px-6">
          <Link href="/products">Shop all products</Link>
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-md px-6">
          <Link href="/">Back to home</Link>
        </Button>
      </div>
    </div>
  );
}

export function CartView({
  signedIn,
  abandonedOrderId,
  actions,
}: {
  signedIn: boolean;
  abandonedOrderId: string | null;
  actions: CartActions;
}) {
  const cart = useCart();
  const reduceMotion = useReducedMotion();
  // Captured once: the notice stays mounted after the query string is removed.
  const [abandoned] = useState(abandonedOrderId);
  const { state, reload } = useCartCatalog(
    cart.lines.map((l) => l.productId),
    cart.hydrated,
    actions.loadProducts,
  );

  const notice = abandoned ? (
    <AbandonCheckoutNotice
      orderId={abandoned}
      abandonCheckout={actions.abandonCheckout}
      retryCheckout={actions.retryCheckout}
    />
  ) : null;

  if (!cart.hydrated || (state.status === "loading" && cart.lines.length > 0)) {
    return (
      <Shell notice={notice}>
        <p role="status" className="sr-only">
          Loading your cart…
        </p>
        <CartSkeleton />
      </Shell>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <Shell notice={notice}>
        <EmptyCart />
      </Shell>
    );
  }

  if (state.status === "error") {
    return (
      <Shell notice={notice}>
        <div className="flex flex-col items-start gap-4 rounded-lg border border-destructive/30 bg-destructive/5 p-6">
          <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {state.message}
          </p>
          <Button type="button" variant="outline" onClick={reload} className="h-10 rounded-md">
            <RotateCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      </Shell>
    );
  }

  const products = state.status === "ready" ? state.products : new Map<string, StorefrontProduct>();
  const { rows, excludedCount, hasProblems, currency, subtotal, purchasableUnits } = summarizeCart(
    cart.lines,
    products,
  );

  return (
    <Shell notice={notice}>
      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
        <div className="flex flex-col">
          <div className="hidden items-center justify-between border-b pb-3 text-xs font-medium tracking-wider text-muted-foreground uppercase sm:flex">
            <span>Product</span>
            <span>Total</span>
          </div>
          <ul className="flex flex-col divide-y border-b sm:border-t-0" aria-label="Cart items">
            <AnimatePresence initial={false} mode="popLayout">
              {rows.map((row) => (
                <motion.li
                  key={row.line.productId}
                  layout={!reduceMotion}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
                  transition={{ duration: 0.3, ease: EASE }}
                >
                  <CartLineItem row={row} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>

        <aside
          aria-labelledby="order-summary-heading"
          className="flex flex-col gap-5 rounded-lg bg-muted/50 p-6 lg:sticky lg:top-24"
        >
          <h2 id="order-summary-heading" className="text-lg font-semibold tracking-tight">
            Order summary
          </h2>
          <dl className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">
                Subtotal ({purchasableUnits} {purchasableUnits === 1 ? "item" : "items"})
              </dt>
              <dd>
                <Price amountMinor={subtotal} currency={currency} />
              </dd>
            </div>
            <div className="flex items-center justify-between border-t pt-3">
              <dt className="font-semibold">Total</dt>
              <dd>
                <Price amountMinor={subtotal} currency={currency} className="text-xl font-semibold" />
              </dd>
            </div>
          </dl>
          <p className="text-xs text-muted-foreground">
            Free shipping on all orders. Prices and stock are confirmed when you
            check out.
          </p>
          {hasProblems ? (
            <p className="text-sm text-muted-foreground">
              Excludes {excludedCount} {excludedCount === 1 ? "item" : "items"} that can&apos;t be
              bought as they are.
            </p>
          ) : null}
          {signedIn ? (
            <CheckoutButton
              lines={cart.lines}
              disabled={hasProblems}
              onStockError={reload}
              startCheckout={actions.startCheckout}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <Button asChild className="h-12 w-full rounded-md text-sm font-semibold">
                <Link href="/sign-in?next=/cart">
                  <LogIn aria-hidden="true" />
                  Sign in to check out
                </Link>
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                New to FastCart?{" "}
                <Link
                  href="/sign-up?next=/cart"
                  className="rounded-sm font-medium text-foreground underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Create an account
                </Link>
              </p>
            </div>
          )}
          {hasProblems ? (
            <p className="text-sm font-medium text-destructive">
              Fix the highlighted items before checking out.
            </p>
          ) : null}
          <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Secure payment by Stripe
          </p>
        </aside>
      </div>
    </Shell>
  );
}
