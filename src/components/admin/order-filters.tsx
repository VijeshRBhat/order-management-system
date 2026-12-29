import Link from "next/link";
import type { OrderStatus } from "@/lib/database.types";
import { ORDER_STATUSES, ORDER_STATUS_LABELS } from "@/domain/order-status";
import { buttonClass } from "@/components/forms/form-controls";

const CONTROL_CLASS =
  "block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm focus-visible:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none";

/** Plain GET form: filters live in the URL, so results are linkable and work without JS. */
export function OrderFilters({
  status,
  query,
  invalidQuery = false,
}: {
  status?: OrderStatus;
  query: string;
  invalidQuery?: boolean;
}) {
  return (
    <form
      method="get"
      action="/admin/orders"
      role="search"
      aria-label="Filter orders"
      className="flex flex-wrap items-end gap-3"
    >
      <div className="space-y-1">
        <label
          htmlFor="orders-status"
          className="block text-sm font-medium text-zinc-800"
        >
          Status
        </label>
        <select
          id="orders-status"
          name="status"
          defaultValue={status ?? ""}
          className={CONTROL_CLASS}
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((value) => (
            <option key={value} value={value}>
              {ORDER_STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </div>
      <div className="min-w-64 flex-1 space-y-1">
        <label
          htmlFor="orders-query"
          className="block text-sm font-medium text-zinc-800"
        >
          Search
        </label>
        <input
          id="orders-query"
          name="q"
          type="search"
          defaultValue={query}
          maxLength={254}
          aria-describedby={
            invalidQuery
              ? "orders-query-error orders-query-hint"
              : "orders-query-hint"
          }
          aria-invalid={invalidQuery || undefined}
          className={CONTROL_CLASS}
        />
        {invalidQuery ? (
          <p
            id="orders-query-error"
            role="alert"
            className="text-xs text-red-700"
          >
            Search must be a full order ID or part of an email (letters, digits
            and @ . _ + -).
          </p>
        ) : null}
        <p id="orders-query-hint" className="text-xs text-zinc-600">
          Full order ID, or part of the customer&apos;s email.
        </p>
      </div>
      <div className="flex gap-2 pb-5">
        <button type="submit" className={buttonClass("primary")}>
          Apply
        </button>
        <Link href="/admin/orders" className={buttonClass("secondary")}>
          Reset
        </Link>
      </div>
    </form>
  );
}
