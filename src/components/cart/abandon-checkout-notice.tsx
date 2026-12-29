"use client";

import { AlertCircle, Info, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CartActions } from "@/components/cart/cart-actions";
import { cn } from "@/lib/utils";

type Notice = { tone: "info" | "error"; message: string };

/**
 * Shown when Stripe sends the customer back via cancel_url. Releases the
 * order's reservation exactly once, then strips the query string so a reload
 * does not repeat the call.
 */
export function AbandonCheckoutNotice({
  orderId,
  abandonCheckout,
}: {
  orderId: string;
  abandonCheckout: CartActions["abandonCheckout"];
}) {
  const router = useRouter();
  const started = useRef(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void abandonCheckout(orderId).then((result) => {
      if (!result.ok) {
        setNotice({ tone: "error", message: result.error });
      } else if (result.data.outcome === "payment_in_progress") {
        setNotice({
          tone: "info",
          message: "Your payment is already being processed. Check My orders for confirmation.",
        });
      } else {
        setNotice({
          tone: "info",
          message: "Checkout cancelled. Your items are still in your cart.",
        });
      }
      router.replace("/cart", { scroll: false });
    });
  }, [orderId, router, abandonCheckout]);

  const base =
    "flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-soft animate-fade-up [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0";

  if (!notice) {
    return (
      <p role="status" className={cn(base, "border-border bg-card text-muted-foreground")}>
        <Loader2 className="animate-spin" aria-hidden="true" />
        Cancelling your checkout…
      </p>
    );
  }

  const isError = notice.tone === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={cn(
        base,
        isError
          ? "border-destructive/30 bg-destructive/10 text-destructive"
          : "border-info/30 bg-info/10 text-info-foreground",
      )}
    >
      {isError ? <AlertCircle aria-hidden="true" /> : <Info aria-hidden="true" />}
      {notice.message}
    </p>
  );
}
