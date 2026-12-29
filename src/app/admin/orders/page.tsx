import type { Metadata } from "next";
import { z } from "zod";
import { isId } from "@/domain/ids";
import { isOrderStatus } from "@/domain/order-status";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminOrderRepository } from "@/repositories/admin-order-repository";
import { OrderFilters } from "@/components/admin/order-filters";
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
  const isEmailFragment = !isOrderId && EMAIL_SEARCH_PATTERN.test(query);

  return {
    status: isOrderStatus(rawStatus) ? rawStatus : undefined,
    query,
    page,
    orderId: isOrderId ? query.toLowerCase() : undefined,
    emailContains: isEmailFragment ? query : undefined,
    invalidQuery: query.length > 0 && !isOrderId && !isEmailFragment,
  };
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { supabase } = await requireAdminPage("/admin/orders");
  const filters = parseFilters(await searchParams);
  const { orders, total } = filters.invalidQuery
    ? { orders: [], total: 0 }
    : await new AdminOrderRepository(supabase).list({
        status: filters.status,
        orderId: filters.orderId,
        emailContains: filters.emailContains,
        page: filters.page,
        pageSize: PAGE_SIZE,
      });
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
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
      <OrderFilters
        status={filters.status}
        query={filters.query}
        invalidQuery={filters.invalidQuery}
      />
      <p className="text-sm text-zinc-700" role="status">
        {total === 1 ? "1 order" : `${total} orders`}
      </p>
      <OrdersTable orders={orders} />
      <Pagination page={filters.page} pageCount={pageCount} hrefFor={hrefFor} />
    </div>
  );
}
