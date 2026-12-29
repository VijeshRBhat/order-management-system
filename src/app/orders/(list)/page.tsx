import { ChevronRight, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime } from "@/domain/datetime";
import { Container } from "@/components/layout/container";
import { StatusBadge } from "@/components/orders/status-badge";
import { Price } from "@/components/storefront/price";
import { Button } from "@/components/ui/button";
import { requireUserPage } from "@/lib/auth/session";
import { CustomerOrderRepository } from "@/repositories/customer-order-repository";

export const metadata: Metadata = { title: "My orders" };

export default async function MyOrdersPage() {
  const { user, supabase } = await requireUserPage("/orders");
  const orders = await new CustomerOrderRepository(supabase).listForUser(user.id);
  const pendingCount = orders.filter((order) => order.status === "pending_payment").length;

  return (
    <Container size="narrow" className="py-10 sm:py-14">
      <section aria-labelledby="orders-heading" className="flex flex-col gap-8">
        <header className="flex flex-col gap-2">
          <h1 id="orders-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
            My orders
          </h1>
          <p className="text-muted-foreground">
            {orders.length === 0
              ? "Orders you place will appear here."
              : `${orders.length} ${orders.length === 1 ? "order" : "orders"}, newest first.`}
            {pendingCount > 0
              ? ` ${pendingCount} awaiting payment: open ${pendingCount === 1 ? "it" : "one"} to pay or cancel.`
              : null}
          </p>
        </header>

        {orders.length === 0 ? (
          <div className="flex flex-col items-center rounded-lg border border-dashed px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Package className="size-6" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-lg font-semibold">No orders yet</h2>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              When you place an order, you can follow its payment and fulfilment here.
            </p>
            <Button asChild className="mt-6 h-11 rounded-md px-6">
              <Link href="/products">Start shopping</Link>
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col gap-3" aria-label="Your orders, newest first">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/orders/${order.id}`}
                  className="group flex flex-col gap-4 rounded-lg border bg-card p-5 transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex-row sm:items-center"
                >
                  <dl className="grid flex-1 grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-xs text-muted-foreground">Order</dt>
                      <dd className="font-mono font-medium">#{order.id.slice(0, 8)}</dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-xs text-muted-foreground">Placed</dt>
                      <dd>
                        <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <dt className="text-xs text-muted-foreground">Total</dt>
                      <dd>
                        <Price amountMinor={order.totalMinor} currency={order.currency} />
                      </dd>
                    </div>
                  </dl>
                  <div className="flex items-center justify-between gap-3 border-t pt-4 sm:border-t-0 sm:pt-0">
                    <StatusBadge status={order.status} />
                    <span className="inline-flex items-center gap-1 text-sm font-medium">
                      {order.status === "pending_payment" ? "Pay or cancel" : "View order"}
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 transition-transform group-hover:translate-x-0.5"
                      />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Container>
  );
}
