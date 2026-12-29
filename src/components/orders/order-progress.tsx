import { Check } from "lucide-react";
import type { OrderStatus } from "@/lib/database.types";
import { cn } from "@/lib/utils";

const STEPS = ["Order placed", "Paid", "Fulfilled"] as const;

/** Index of the last completed step for statuses on the happy path. */
const REACHED: Partial<Record<OrderStatus, number>> = {
  pending_payment: 0,
  paid: 1,
  fulfilled: 2,
};

const OFF_PATH: Partial<Record<OrderStatus, string>> = {
  cancelled: "This order was cancelled before payment, so you were not charged and the items were released.",
  refunded: "This order was refunded. The payment was returned through Stripe.",
};

/**
 * Customer-facing progress tracker (placed, paid, fulfilled). Cancelled and
 * refunded orders leave the happy path, so they get a plain explanation instead.
 */
export function OrderProgress({ status }: { status: OrderStatus }) {
  const offPath = OFF_PATH[status];
  if (offPath) {
    return <p className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">{offPath}</p>;
  }
  const reached = REACHED[status] ?? 0;

  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Order progress">
      {STEPS.map((step, index) => {
        const done = index <= reached;
        const current = index === reached;
        return (
          <li key={step} className="flex flex-col gap-2" aria-current={current ? "step" : undefined}>
            <span
              aria-hidden="true"
              className={cn("h-1.5 rounded-full", done ? "bg-foreground" : "bg-border")}
            />
            <span
              className={cn(
                "flex items-center gap-1.5 text-xs font-medium sm:text-sm",
                done ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {done ? <Check aria-hidden="true" className="size-3.5 shrink-0" /> : null}
              {step}
              <span className="sr-only">{done ? " (complete)" : " (not yet)"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
