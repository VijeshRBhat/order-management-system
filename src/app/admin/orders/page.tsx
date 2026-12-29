import type { Metadata } from "next";
import { z } from "zod";
import { isId } from "@/domain/ids";
import { ORDER_STATUS_LABELS, isOrderStatus } from "@/domain/order-status";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminOrderRepository, SHORT_ID_PATTERN } from "@/repositories/admin-order-repository";
import { OrderFilters } from "@/components/admin/order-filters";
import { PageHeader } from "@/components/admin/page-header";
import { OrdersTable } from "@/components/admin/orders-table";
import { Pagination } from "@/components/admin/pagination";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 20;
/**
 * Email search accepts only characters that can appear in an email address.
 * This keeps PostgREST wildcards (*) literal and stops free text (which an
 * upstream WAF may reject) from ever reaching the database query.
 */
const EMAIL_SEARCH_PATTERN = /^[a-z0-9@._+-]+$/i;
const MAX_PAGE = 10_000;

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Normalise untrusted query-string values; anything invalid falls back to a default. */
function parseFilters(params: SearchParams) {
  const rawStatus = first(params.status);
  const query = (first(params.q) ?? "").trim().slice(0, 254);
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE)
    .catch(1)
    .parse(first(params.page) ?? 1);
  const isOrderId = isId(query);
  const shortId = query.replace(/^#/, "");
  const isShortId = !isOrderId && SHORT_ID_PATTERN.test(shortId);
  const isEmailFragment = !isOrderId && !isShortId && EMAIL_SEARCH_PATTERN.test(query);

  return {
    status: isOrderStatus(rawStatus) ? rawStatus : undefined,
    query,
    page,
    orderId: isOrderId ? query.toLowerCase() : undefined,
    shortId: isShortId ? shortId.toLowerCase() : undefined,
    emailContains: isEmailFragment ? query : undefined,
    invalidQuery: query.length > 0 && !isOrderId && !isShortId && !isEmailFragment,
  };
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { supabase } = await requireAdminPage("/admin/orders");
  const filters = parseFilters(await searchParams);
  const repository = new AdminOrderRepository(supabase);
  const [{ orders, total }, counts] = await Promise.all([
    filters.invalidQuery
      ? { orders: [], total: 0 }
      : repository.list({
          status: filters.status,
          orderId: filters.orderId,
          shortId: filters.shortId,
          emailContains: filters.emailContains,
          page: filters.page,
          pageSize: PAGE_SIZE,
        }),
    repository.countByStatus(),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const hrefFor = (page: number): string => {
    const params = new URLSearchParams();
    if (filters.status) params.set("status", filters.status);
    if (filters.query) params.set("q", filters.query);
    if (page > 1) params.set("page", String(page));
    const qs = params.toString();
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  };

  return (
    <>
      <PageHeader title="Orders" description="Search, filter and manage every order placed in the store." />
      <div className="animate-fade-up space-y-4" style={{ animationDelay: "80ms" }}>
        <OrderFilters
          status={filters.status}
          query={filters.query}
          invalidQuery={filters.invalidQuery}
          counts={counts}
        />
        <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
          <div className="flex items-center justify-between gap-3 border-b px-5 py-3">
            <p className="text-sm text-muted-foreground" role="status">
              <span className="font-medium text-foreground tabular-nums">{total}</span>{" "}
              {total === 1 ? "order" : "orders"}
              {filters.status ? <> · {ORDER_STATUS_LABELS[filters.status]}</> : null}
              {filters.query && !filters.invalidQuery ? <> · matching &ldquo;{filters.query}&rdquo;</> : null}
            </p>
          </div>
          <OrdersTable orders={orders} filtered={Boolean(filters.status || filters.query)} />
        </div>
        <Pagination page={filters.page} pageCount={pageCount} hrefFor={hrefFor} />
      </div>
    </>
  );
}
