import { Search, X } from "lucide-react";
import Link from "next/link";
import type { OrderStatus } from "@/lib/database.types";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/domain/order-status";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function ordersHref(status: OrderStatus | undefined, query: string): string {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (query) params.set("q", query);
  const qs = params.toString();
  return qs ? `/admin/orders?${qs}` : "/admin/orders";
}

/**
 * Status pills are links and search is a plain GET form: filters live in the URL,
 * so results are linkable and work without JS. Each keeps the other filter.
 */
export function OrderFilters({
  status,
  query,
  invalidQuery = false,
  counts,
}: {
  status?: OrderStatus;
  query: string;
  invalidQuery?: boolean;
  counts: Record<OrderStatus, number>;
}) {
  const all = ORDER_STATUSES.reduce((sum, value) => sum + counts[value], 0);
  const pills: { value: OrderStatus | undefined; label: string; count: number }[] = [
    { value: undefined, label: "All", count: all },
    ...ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value], count: counts[value] })),
  ];

  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
      <nav aria-label="Filter by status" className="-mx-1 overflow-x-auto px-1 pb-1">
        <ul className="inline-flex min-w-max items-center gap-1 rounded-xl border bg-muted/60 p-1">
          {pills.map((pill) => {
            const current = pill.value === status;
            return (
              <li key={pill.value ?? "all"}>
                <Link
                  href={ordersHref(pill.value, query)}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    current
                      ? "bg-card text-foreground shadow-soft ring-1 ring-foreground/5"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {pill.label}
                  <span
                    className={cn(
                      "rounded-md px-1.5 text-xs tabular-nums",
                      current ? "bg-muted text-foreground" : "text-muted-foreground/80",
                    )}
                  >
                    {pill.count}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <form
        method="get"
        action="/admin/orders"
        role="search"
        aria-label="Search orders"
        className="w-full space-y-1.5 xl:max-w-sm"
      >
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <label htmlFor="orders-query" className="sr-only">
          Search
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              id="orders-query"
              name="q"
              type="search"
              defaultValue={query}
              maxLength={254}
              placeholder="Order ID or customer email"
              aria-describedby={invalidQuery ? "orders-query-error orders-query-hint" : "orders-query-hint"}
              aria-invalid={invalidQuery || undefined}
              className="h-9 w-full min-w-0 rounded-lg border border-input bg-card pr-3 pl-9 text-sm shadow-xs transition-[color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30"
            />
          </div>
          <Button type="submit" size="lg" className="h-9 px-3.5">
            Search
          </Button>
          {query || status ? (
            <Button asChild variant="ghost" size="lg" className="h-9 px-3">
              <Link href="/admin/orders">
                <X aria-hidden="true" />
                Reset
              </Link>
            </Button>
          ) : null}
        </div>
        {invalidQuery ? (
          <p id="orders-query-error" role="alert" className="text-xs text-destructive">
            Search must be an order ID (full, or the 8 characters shown as #xxxxxxxx) or part of an email (letters, digits and @ . _ + -).
          </p>
        ) : null}
        <p id="orders-query-hint" className="text-xs text-muted-foreground">
          Order ID (full or the 8-character #short id), or part of the customer&apos;s email.
        </p>
      </form>
    </div>
  );
}
