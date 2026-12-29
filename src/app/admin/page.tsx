import { AlertTriangle, ArrowRight, Clock, PackageCheck, PoundSterling, Receipt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime } from "@/domain/datetime";
import { formatMoney } from "@/domain/money";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminOrderRepository } from "@/repositories/admin-order-repository";
import { AdminProductRepository } from "@/repositories/admin-product-repository";
import { AdminCard } from "@/components/admin/admin-card";
import { PageHeader } from "@/components/admin/page-header";
import { ProductThumb } from "@/components/admin/product-thumb";
import { StatCard } from "@/components/admin/stat-card";
import { LOW_STOCK_THRESHOLD } from "@/components/admin/stock-level";
import { StatusBreakdown } from "@/components/admin/status-breakdown";
import { StatusBadge } from "@/components/orders/status-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const RECENT_ORDERS = 5;
const LOW_STOCK_SHOWN = 5;

/** Midnight UTC today; timestamps across the admin are shown in UTC. */
function startOfTodayUtc(): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
}

export default async function AdminDashboardPage() {
  const { supabase } = await requireAdminPage("/admin");
  const orders = new AdminOrderRepository(supabase);
  const [statusCounts, ordersToday, revenue, recent, lowStock] = await Promise.all([
    orders.countByStatus(),
    orders.countCreatedSince(startOfTodayUtc()),
    orders.revenueByCurrency(),
    orders.list({ page: 1, pageSize: RECENT_ORDERS }),
    new AdminProductRepository(supabase).listLowStock(LOW_STOCK_THRESHOLD),
  ]);
  const [primaryRevenue, ...otherRevenue] = revenue;
  const capturedOrders = statusCounts.paid + statusCounts.fulfilled;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="A snapshot of orders, revenue and inventory across the store."
        actions={
          <>
            <Button asChild variant="outline" size="lg">
              <Link href="/admin/products/new">New product</Link>
            </Button>
            <Button asChild size="lg">
              <Link href="/admin/orders">
                View orders
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
            </Button>
          </>
        }
      />

      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Revenue"
          icon={PoundSterling}
          tone="brand"
          value={primaryRevenue ? formatMoney(primaryRevenue.totalMinor, primaryRevenue.currency) : formatMoney(0, "gbp")}
          hint={
            otherRevenue.length > 0
              ? `Plus ${otherRevenue.map((r) => formatMoney(r.totalMinor, r.currency)).join(", ")}`
              : `From ${capturedOrders} paid and fulfilled ${capturedOrders === 1 ? "order" : "orders"}`
          }
        />
        <StatCard
          label="Orders today"
          icon={Receipt}
          tone="info"
          delayMs={60}
          value={ordersToday}
          hint={`${recent.total} ${recent.total === 1 ? "order" : "orders"} all time`}
        />
        <StatCard
          label="Pending payment"
          icon={Clock}
          tone="warning"
          delayMs={120}
          value={statusCounts.pending_payment}
          hint="Stock reserved until checkout completes or expires"
        />
        <StatCard
          label="Low stock"
          icon={lowStock.length > 0 ? AlertTriangle : PackageCheck}
          tone={lowStock.length > 0 ? "warning" : "success"}
          delayMs={180}
          value={lowStock.length}
          hint={`Active products with ${LOW_STOCK_THRESHOLD} or fewer on hand`}
        />
      </dl>

      <div className="grid gap-6 lg:grid-cols-5">
        <AdminCard
          title="Recent orders"
          description="The latest orders placed in the store."
          className="animate-fade-up lg:col-span-3 lg:self-start"
          style={{ animationDelay: "220ms" }}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/orders">
                All orders
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
            </Button>
          }
        >
          {recent.orders.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">No orders yet.</p>
          ) : (
            <ul className="divide-y">
              {recent.orders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={`/admin/orders/${order.id}`}
                    className="flex items-center gap-4 px-5 py-3.5 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{order.customerEmail}</span>
                      <span className="block text-xs text-muted-foreground">
                        <span className="sr-only">Order </span>
                        <span className="font-mono">{order.id.slice(0, 8)}</span> ·{" "}
                        <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
                      </span>
                    </span>
                    <span className="flex shrink-0 flex-col-reverse items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                      <StatusBadge status={order.status} />
                      <span className="text-right text-sm font-medium tabular-nums sm:w-20">
                        {formatMoney(order.totalMinor, order.currency)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>

        <div className="animate-fade-up space-y-6 lg:col-span-2" style={{ animationDelay: "280ms" }}>
        <AdminCard
          title="Orders by status"
          description={`${recent.total} ${recent.total === 1 ? "order" : "orders"} in total.`}
        >
          <div className="p-5">
            <StatusBreakdown counts={statusCounts} />
          </div>
        </AdminCard>

        <AdminCard
          title="Low stock"
          description={`Active products with ${LOW_STOCK_THRESHOLD} or fewer units on hand.`}
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/admin/products">
                All products
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
            </Button>
          }
        >
          {lowStock.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
              <PackageCheck aria-hidden="true" className="size-6 text-success" />
              <p className="text-sm text-muted-foreground">Every active product is well stocked.</p>
            </div>
          ) : (
            <ul className="divide-y">
              {lowStock.slice(0, LOW_STOCK_SHOWN).map((product) => (
                <li key={product.id}>
                  <Link
                    href={`/admin/products/${product.id}`}
                    className="flex items-center gap-3 px-5 py-3.5 transition-colors outline-none hover:bg-muted/50 focus-visible:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                  >
                    <ProductThumb src={product.imageUrl} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{product.name}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{product.sku}</span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                        product.onHand === 0
                          ? "bg-destructive/10 text-destructive"
                          : "bg-warning/15 text-warning-foreground",
                      )}
                    >
                      {product.onHand === 0 ? "Out of stock" : `${product.onHand} left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {lowStock.length > LOW_STOCK_SHOWN ? (
            <p className="border-t px-5 py-3 text-xs text-muted-foreground">
              And {lowStock.length - LOW_STOCK_SHOWN} more low-stock{" "}
              {lowStock.length - LOW_STOCK_SHOWN === 1 ? "product" : "products"}.
            </p>
          ) : null}
        </AdminCard>
        </div>
      </div>
    </>
  );
}
