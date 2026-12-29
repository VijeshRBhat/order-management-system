"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { CartActions } from "@/components/cart/cart-actions";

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

  if (!notice) {
    return (
      <p role="status" className="rounded-md bg-zinc-100 px-4 py-3 text-sm text-zinc-800">
        Cancelling your checkout…
      </p>
    );
  }

  return (
    <p
      role={notice.tone === "error" ? "alert" : "status"}
      className={
        notice.tone === "error"
          ? "rounded-md bg-red-50 px-4 py-3 text-sm text-red-800"
          : "rounded-md bg-zinc-100 px-4 py-3 text-sm text-zinc-800"
      }
    >
      {notice.message}
    </p>
  );
}
