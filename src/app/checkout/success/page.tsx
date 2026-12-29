import { ArrowRight, RefreshCw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isId } from "@/domain/ids";
import { ClearCart } from "@/components/cart/clear-cart";
import { Container } from "@/components/layout/container";
import { ConfirmationIcon } from "@/components/orders/confirmation-icon";
import { OrderLinesTable } from "@/components/orders/order-lines-table";
import { StatusBadge } from "@/components/orders/status-badge";
import { Button } from "@/components/ui/button";
import type { OrderStatus } from "@/lib/database.types";
import { requireUserPage } from "@/lib/auth/session";
import { CustomerOrderRepository } from "@/repositories/customer-order-repository";

export const metadata: Metadata = { title: "Order confirmation" };
export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Statuses that mean the payment was captured (the cart can be emptied). */
const PAID_OR_LATER: ReadonlySet<OrderStatus> = new Set(["paid", "fulfilled", "refunded"]);

/**
 * Landing page after Stripe Checkout. Read-only: the order only becomes paid
 * when the verified webhook arrives, never because the customer reached this URL.
 */
export default async function CheckoutSuccessPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const orderId = typeof params.order_id === "string" ? params.order_id : "";
  const selfPath = `/checkout/success?order_id=${encodeURIComponent(orderId)}`;
  const { user, supabase } = await requireUserPage(selfPath);
  if (!isId(orderId)) notFound();

  const order = await new CustomerOrderRepository(supabase).getForUser(user.id, orderId);
  if (!order) notFound();

  const paid = PAID_OR_LATER.has(order.status);
  const pending = order.status === "pending_payment";
  const cancelled = order.status === "cancelled";

  return (
    <div className="relative isolate overflow-hidden">
      {paid ? (
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 -z-10 h-[420px] bg-aurora opacity-80 [mask-image:linear-gradient(to_bottom,black,transparent)]"
        />
      ) : null}
      <Container size="narrow" className="py-12 sm:py-16">
        <article aria-labelledby="confirmation-heading" className="flex flex-col gap-8">
          {paid ? (
            <ClearCart orderId={order.id} productIds={order.items.map((item) => item.productId)} />
          ) : null}
          <header className="flex flex-col items-center gap-5 text-center animate-fade-up">
            <ConfirmationIcon state={paid ? "paid" : cancelled ? "cancelled" : "pending"} />
            <div className="flex flex-col items-center gap-3">
              <h1
                id="confirmation-heading"
                className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
              >
                {paid
                  ? "Thank you — your order is confirmed"
                  : cancelled
                    ? "Order cancelled"
                    : "Payment processing"}
              </h1>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-full border bg-card px-3 py-1 font-mono text-xs text-muted-foreground shadow-soft">
                  Order #{order.id.slice(0, 8)}
                </span>
                <StatusBadge status={order.status} />
              </div>
            </div>
          </header>

          {pending ? (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm text-warning-foreground sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="flex items-start gap-2.5">
                <span aria-hidden="true" className="relative mt-1.5 flex size-2 shrink-0">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-warning opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-warning" />
                </span>
                Payment processing — confirmation arrives from Stripe. This usually takes a few
                seconds.
              </p>
              <Button asChild variant="outline" size="sm" className="shrink-0 rounded-full">
                <Link href={selfPath}>
                  <RefreshCw aria-hidden="true" />
                  Refresh status
                </Link>
              </Button>
            </div>
          ) : null}
          {cancelled ? (
            <p
              role="status"
              className="rounded-2xl border bg-muted/60 p-4 text-center text-sm text-muted-foreground"
            >
              This order was cancelled and was not charged. Your cart has been kept so you can try
              again.
            </p>
          ) : null}
          {paid ? (
            <p className="text-center text-sm text-muted-foreground">
              Payment received for the account{" "}
              <span className="font-medium text-foreground">{order.customerEmail}</span>. You can
              track this order in My orders.
            </p>
          ) : null}

          <section
            aria-labelledby="summary-heading"
            className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6"
          >
            <h2 id="summary-heading" className="mb-4 text-lg font-semibold tracking-tight">
              Order <span className="font-mono">#{order.id.slice(0, 8)}</span>
            </h2>
            <OrderLinesTable
              items={order.items}
              totalMinor={order.totalMinor}
              currency={order.currency}
            />
          </section>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
            <Button asChild variant="outline" className="h-11 rounded-full px-6">
              <Link href="/">Continue shopping</Link>
            </Button>
            <Button asChild className="h-11 rounded-full px-6">
              <Link href={`/orders/${order.id}`}>
                View order details
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </article>
      </Container>
    </div>
  );
}
