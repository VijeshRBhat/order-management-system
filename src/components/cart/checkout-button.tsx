"use client";

import { Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { CartLineInput } from "@/domain/types";
import type { CartActions } from "@/components/cart/cart-actions";
import { Button } from "@/components/ui/button";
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
      <Button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        aria-busy={busy || undefined}
        className="h-12 w-full rounded-xl bg-brand-gradient text-sm font-semibold text-brand-foreground shadow-soft transition-all hover:opacity-95 hover:shadow-lift"
      >
        {busy ? (
          <Loader2 className="animate-spin" aria-hidden="true" />
        ) : (
          <Lock aria-hidden="true" />
        )}
        {redirecting ? "Redirecting to payment…" : pending ? "Reserving your items…" : "Checkout"}
      </Button>
      {error ? (
        <p
          role="alert"
          className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4"
        >
          {error.message}
          {error.code === "not_authenticated" ? (
            <>
              {" "}
              <Link href="/sign-in?next=/cart">Sign in</Link>
            </>
          ) : null}
          {error.code === "too_many_pending_orders" ? (
            <>
              {" "}
              <Link href="/orders">View my orders</Link>
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
