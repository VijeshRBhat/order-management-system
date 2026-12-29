import { ArrowRight, ChevronRight, Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime } from "@/domain/datetime";
import { Container } from "@/components/layout/container";
import { StatusBadge } from "@/components/orders/status-badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/domain/money";
import { requireUserPage } from "@/lib/auth/session";
import { CustomerOrderRepository } from "@/repositories/customer-order-repository";

export const metadata: Metadata = { title: "My orders" };

export default async function MyOrdersPage() {
  const { user, supabase } = await requireUserPage("/orders");
  const orders = await new CustomerOrderRepository(supabase).listForUser(user.id);

  return (
    <Container size="narrow" className="py-10 sm:py-14">
      <section aria-labelledby="orders-heading" className="flex flex-col gap-8">
        <header className="flex flex-col gap-2 animate-fade-up">
          <h1 id="orders-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
            My orders
          </h1>
          <p className="text-muted-foreground">Track payments, deliveries and past purchases.</p>
        </header>
        {orders.length === 0 ? (
          <div className="relative isolate overflow-hidden rounded-3xl border bg-card px-6 py-16 text-center shadow-soft animate-fade-up">
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-dots [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]"
            />
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Package className="size-6" aria-hidden="true" />
            </div>
            <p className="mt-5 font-medium">You have no orders yet.</p>
            <p className="mx-auto mt-1 max-w-xs text-sm text-muted-foreground">
              When you place an order, you&apos;ll be able to follow it here.
            </p>
            <Button asChild className="mt-6 h-10 rounded-full px-5">
              <Link href="/">
                Browse products
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col gap-3" aria-label="Your orders, newest first">
            {orders.map((order, index) => (
              <li
                key={order.id}
                className="animate-fade-up"
                style={{ animationDelay: `${Math.min(index, 10) * 40}ms` }}
              >
                <Link
                  href={`/orders/${order.id}`}
                  className="group flex items-center gap-4 rounded-2xl border bg-card p-4 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-5"
                >
                  <span
                    aria-hidden="true"
                    className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground transition-colors group-hover:bg-accent group-hover:text-accent-foreground sm:flex"
                  >
                    <Package className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-mono text-sm font-medium text-foreground">
                      <span className="sr-only">Order </span>#{order.id.slice(0, 8)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      <span className="sr-only">Placed </span>
                      <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1.5">
                    <span className="font-semibold tabular-nums">
                      {formatMoney(order.totalMinor, order.currency)}
                    </span>
                    <StatusBadge status={order.status} />
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Container>
  );
}
