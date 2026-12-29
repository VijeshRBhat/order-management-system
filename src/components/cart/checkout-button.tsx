"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { CartLineInput } from "@/domain/types";
import type { CartActions } from "@/components/cart/cart-actions";
import type { DomainErrorCode } from "@/lib/errors";

const STOCK_ERRORS: ReadonlySet<DomainErrorCode> = new Set([
  "insufficient_stock",
  "product_unavailable",
]);

/**
 * Starts checkout on the server (which re-prices and reserves stock from the
 * database) and redirects to Stripe. Only ids and quantities are sent.
 */
export function CheckoutButton({
  lines,
  disabled,
  onStockError,
  startCheckout,
}: {
  lines: readonly CartLineInput[];
  startCheckout: CartActions["startCheckout"];
  disabled: boolean;
  /** Called when the server rejects the cart for stock reasons, so availability can be reloaded. */
  onStockError: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<{ code: DomainErrorCode; message: string } | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  function onClick() {
    setError(null);
    startTransition(async () => {
      const result = await startCheckout(
        lines.map(({ productId, quantity }) => ({ productId, quantity })),
      );
      if (result.ok) {
        setRedirecting(true);
        window.location.assign(result.data.url);
        return;
      }
      setError({ code: result.code, message: result.error });
      if (STOCK_ERRORS.has(result.code)) onStockError();
    });
  }

  const busy = pending || redirecting;

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        aria-busy={busy || undefined}
        className="inline-flex h-11 items-center justify-center rounded-md bg-zinc-900 px-5 text-sm font-semibold text-white hover:bg-zinc-700 disabled:cursor-not-allowed disabled:bg-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2"
      >
        {redirecting ? "Redirecting to payment…" : pending ? "Reserving your items…" : "Checkout"}
      </button>
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error.message}
          {error.code === "not_authenticated" ? (
            <>
              {" "}
              <Link href="/sign-in?next=/cart" className="font-medium underline">
                Sign in
              </Link>
            </>
          ) : null}
          {error.code === "too_many_pending_orders" ? (
            <>
              {" "}
              <Link href="/orders" className="font-medium underline">
                View my orders
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
