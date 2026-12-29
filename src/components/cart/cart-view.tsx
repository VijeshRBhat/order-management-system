"use client";

import {
  AlertTriangle,
  ArrowRight,
  LogIn,
  RotateCw,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { maxSelectableQuantity } from "@/domain/cart-limits";
import { formatMoney } from "@/domain/money";
import type { StorefrontProduct } from "@/domain/types";
import { AbandonCheckoutNotice } from "@/components/cart/abandon-checkout-notice";
import type { CartActions } from "@/components/cart/cart-actions";
import { CheckoutButton } from "@/components/cart/checkout-button";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityInput } from "@/components/cart/quantity-input";
import { problemMessage, summarizeCart, useCartCatalog } from "@/components/cart/use-cart-catalog";
import { ProductImage } from "@/components/products/product-image";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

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
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]" aria-hidden="true">
      <div className="flex flex-col gap-4">
        {[0, 1].map((i) => (
          <div key={i} className="flex gap-4 rounded-2xl border bg-card p-4 shadow-soft">
            <Skeleton className="size-24 shrink-0 rounded-xl" />
            <div className="flex flex-1 flex-col gap-2 py-1">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/4" />
              <Skeleton className="mt-auto h-9 w-28 rounded-full" />
            </div>
          </div>
        ))}
      </div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

function EmptyCart() {
  return (
    <div className="relative isolate overflow-hidden rounded-3xl border bg-card px-6 py-16 text-center shadow-soft animate-fade-up sm:py-20">
      <div className="absolute inset-0 -z-10 bg-aurora opacity-70" aria-hidden="true" />
      <div className="absolute inset-0 -z-10 bg-dots [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" aria-hidden="true" />
      <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-brand-gradient text-brand-foreground shadow-lift">
        <ShoppingBag className="size-7" aria-hidden="true" />
      </div>
      <h2 className="mt-6 text-xl font-semibold tracking-tight">Your cart is empty.</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
        Thoughtfully made goods are waiting. Add something you love and it will show up here.
      </p>
      <Button asChild className="mt-8 h-11 rounded-full px-6">
        <Link href="/">
          Browse products
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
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
    <AbandonCheckoutNotice orderId={abandoned} abandonCheckout={actions.abandonCheckout} />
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
        <div className="flex flex-col items-start gap-4 rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
          <p role="alert" className="flex items-start gap-2 text-sm font-medium text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {state.message}
          </p>
          <Button type="button" variant="outline" onClick={reload} className="rounded-full">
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
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <ul className="flex flex-col gap-4" aria-label="Cart items">
          <AnimatePresence initial={!reduceMotion} mode="popLayout">
            {rows.map(({ line, product, problem }, index) => {
              const problemId = `cart-problem-${line.productId}`;
              const name = product?.name ?? "Unavailable product";
              return (
                <motion.li
                  key={line.productId}
                  layout={!reduceMotion}
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -24, scale: 0.98 }}
                  transition={{ duration: 0.35, ease: EASE, delay: reduceMotion ? 0 : index * 0.04 }}
                  className={cn(
                    "group flex gap-4 rounded-2xl border bg-card p-3 shadow-soft transition-shadow hover:shadow-lift sm:p-4",
                    problem && "border-destructive/40",
                  )}
                >
                  <div className="w-20 shrink-0 sm:w-28">
                    <ProductImage
                      src={product?.imageUrl ?? null}
                      alt={name}
                      sizes="(min-width: 640px) 112px, 80px"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-col gap-1">
                        {product ? (
                          <Link
                            href={`/products/${product.id}`}
                            className="truncate rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            {name}
                          </Link>
                        ) : (
                          <span className="font-medium text-muted-foreground">{name}</span>
                        )}
                        {product ? (
                          <span className="text-sm text-muted-foreground">
                            {formatMoney(product.priceMinor, product.currency)} each
                          </span>
                        ) : null}
                      </div>
                      {product ? (
                        <p
                          className={cn(
                            "shrink-0 text-right font-semibold tabular-nums",
                            problem && "text-muted-foreground line-through",
                          )}
                        >
                          {formatMoney(product.priceMinor * line.quantity, product.currency)}
                        </p>
                      ) : null}
                    </div>
                    {problem ? (
                      <p
                        id={problemId}
                        role="alert"
                        className="flex items-start gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs font-medium text-destructive"
                      >
                        <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                        {problemMessage(problem, product)}
                      </p>
                    ) : null}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
                      {product && product.available > 0 ? (
                        <QuantityInput
                          label={`Quantity for ${name}`}
                          hideLabel
                          value={line.quantity}
                          max={Math.max(maxSelectableQuantity(product.available), line.quantity)}
                          invalid={problem !== null}
                          describedBy={problem ? problemId : undefined}
                          onChange={(quantity) => cart.setQuantity(line.productId, quantity)}
                        />
                      ) : (
                        <span />
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => cart.remove(line.productId)}
                        aria-label={`Remove ${name} from cart`}
                        className="h-9 rounded-full px-3 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 aria-hidden="true" />
                        Remove
                      </Button>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>

        <aside
          aria-labelledby="order-summary-heading"
          className="flex flex-col gap-5 rounded-2xl border bg-card p-6 shadow-soft lg:sticky lg:top-24"
        >
          <h2 id="order-summary-heading" className="text-lg font-semibold tracking-tight">
            Order summary
          </h2>
          <dl className="flex flex-col gap-3 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-muted-foreground">
                Subtotal ({purchasableUnits} {purchasableUnits === 1 ? "item" : "items"})
              </dt>
              <dd className="font-medium tabular-nums">{formatMoney(subtotal, currency)}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-1.5 text-muted-foreground">
                <Truck className="size-4" aria-hidden="true" />
                Shipping
              </dt>
              <dd className="font-medium text-success-foreground">Free</dd>
            </div>
            <Separator className="my-1" />
            <div className="flex items-baseline justify-between">
              <dt className="font-semibold">Total</dt>
              <dd className="text-2xl font-semibold tracking-tight tabular-nums">
                {formatMoney(subtotal, currency)}
              </dd>
            </div>
          </dl>
          {hasProblems ? (
            <p className="text-sm text-muted-foreground">
              Excludes {excludedCount} {excludedCount === 1 ? "item" : "items"} that can&apos;t be
              bought as they are.
            </p>
          ) : null}
          <p className="text-xs text-muted-foreground">
            Prices and stock are confirmed when you check out.
          </p>
          {signedIn ? (
            <CheckoutButton
              lines={cart.lines}
              disabled={hasProblems}
              onStockError={reload}
              startCheckout={actions.startCheckout}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <Button asChild className="h-12 w-full rounded-xl text-sm font-semibold shadow-soft">
                <Link href="/sign-in?next=/cart">
                  <LogIn aria-hidden="true" />
                  Sign in to check out
                </Link>
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                New to Parcel?{" "}
                <Link
                  href="/sign-up"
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
            <ShieldCheck className="size-3.5 text-success" aria-hidden="true" />
            Secure checkout with Stripe
          </p>
        </aside>
      </div>
    </Shell>
  );
}
