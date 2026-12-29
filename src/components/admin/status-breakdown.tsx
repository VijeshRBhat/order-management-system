import Link from "next/link";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/domain/order-status";
import type { OrderStatus } from "@/lib/database.types";
import { cn } from "@/lib/utils";

const BAR_COLORS: Record<OrderStatus, string> = {
  pending_payment: "bg-warning",
  paid: "bg-success",
  fulfilled: "bg-info",
  cancelled: "bg-muted-foreground/40",
  refunded: "bg-brand-2",
};

/** Orders per status as horizontal bars; each row links to the filtered order list. */
export function StatusBreakdown({ counts }: { counts: Record<OrderStatus, number> }) {
  const total = ORDER_STATUSES.reduce((sum, status) => sum + counts[status], 0);
  const max = Math.max(1, ...ORDER_STATUSES.map((status) => counts[status]));

  return (
    <div className="space-y-5">
      {total > 0 ? (
        <div aria-hidden="true" className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
          {ORDER_STATUSES.map((status) =>
            counts[status] > 0 ? (
              <span
                key={status}
                className={cn("h-full first:rounded-l-full last:rounded-r-full", BAR_COLORS[status])}
                style={{ width: `${(counts[status] / total) * 100}%` }}
              />
            ) : null,
          )}
        </div>
      ) : null}
      <ul className="space-y-1">
        {ORDER_STATUSES.map((status) => (
          <li key={status}>
            <Link
              href={`/admin/orders?status=${status}`}
              className="group grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 rounded-lg px-2 py-1.5 text-sm transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex items-center gap-2 text-muted-foreground group-hover:text-foreground">
                <span aria-hidden="true" className={cn("size-2 rounded-full", BAR_COLORS[status])} />
                {ORDER_STATUS_LABELS[status]}
              </span>
              <span aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
                <span
                  className={cn("block h-full rounded-full transition-[width] duration-700", BAR_COLORS[status])}
                  style={{ width: `${(counts[status] / max) * 100}%` }}
                />
              </span>
              <span className="min-w-8 text-right font-medium tabular-nums">{counts[status]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
