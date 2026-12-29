import { ArrowRight, RefreshCw } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isId } from "@/domain/ids";
import { ClearCart } from "@/components/cart/clear-cart";
import { Container } from "@/components/layout/container";
import { ConfirmationIcon } from "@/components/orders/confirmation-icon";
import { OrderItems } from "@/components/orders/order-items";
import { OrderProgress } from "@/components/orders/order-progress";
import { StatusBadge } from "@/components/orders/status-badge";
import { Button } from "@/components/ui/button";
import type { OrderStatus } from "@/lib/database.types";
import { requireUserPage } from "@/lib/auth/session";
import { CustomerOrderRepository } from "@/repositories/customer-order-repository";
import { loadLineImages } from "@/app/orders/_lib/line-images";

export const metadata: Metadata = { title: "Order confirmation" };
export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Statuses that mean the payment was captured (the cart can be emptied). */
const PAID_OR_LATER: ReadonlySet<OrderStatus> = new Set([
  "paid",
  "fulfilled",
  "refunded",
]);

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

  const order = await new CustomerOrderRepository(supabase).getForUser(
    user.id,
    orderId,
  );
  if (!order) notFound();
  const images = await loadLineImages(supabase, order.items);

  const paid = PAID_OR_LATER.has(order.status);
  const pending = order.status === "pending_payment";
  const cancelled = order.status === "cancelled";
  const fulfilled = order.status === "fulfilled";
  const refunded = order.status === "refunded";
  const shortId = order.id.slice(0, 8);

  const nextSteps = fulfilled
    ? [
        "Your order has been fulfilled and is on its way.",
        "You can review it any time in My orders.",
      ]
    : refunded
      ? [
          "Your payment has been refunded to the card you used.",
          "Refunds usually reach your account within 5–10 working days.",
        ]
      : paid
        ? [
            "Your payment was confirmed by Stripe.",
            "Follow fulfilment and any status changes in My orders.",
          ]
        : pending
          ? [
              "Stripe confirms the payment to us directly; this usually takes a few seconds.",
              "Refresh this page to see the latest status.",
              "If you left checkout before paying, you can pay or cancel from My orders.",
            ]
          : [
              "You were not charged for this order.",
              "Your cart has been kept so you can try again.",
            ];

  return (
    <Container size="narrow" className="py-12 sm:py-16">
      <article
        aria-labelledby="confirmation-heading"
        className="flex flex-col gap-10"
      >
        {paid ? (
          <ClearCart
            orderId={order.id}
            productIds={order.items.map((item) => item.productId)}
          />
        ) : null}

        <header className="flex flex-col items-center gap-5 text-center">
          <ConfirmationIcon
            state={paid ? "paid" : cancelled ? "cancelled" : "pending"}
          />
          <div
            className="flex flex-col items-center gap-3"
            role="status"
            aria-live="polite"
          >
            <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
              Order <span className="font-mono">#{shortId}</span>
            </p>
            <h1
              id="confirmation-heading"
              className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
            >
              {fulfilled
                ? "Your order has been fulfilled"
                : refunded
                  ? "Your order was refunded"
                  : paid
                    ? "Thank you, your order is confirmed"
                    : cancelled
                      ? "This order was cancelled"
                      : "We're confirming your payment"}
            </h1>
            <p className="max-w-md text-sm text-pretty text-muted-foreground">
              {fulfilled ? (
                "We've packed and dispatched everything in this order."
              ) : refunded ? (
                "The payment for this order has been returned to you."
              ) : paid ? (
                <>
                  Payment received for{" "}
                  <span className="font-medium text-foreground">
                    {order.customerEmail}
                  </span>
                  .
                </>
              ) : cancelled ? (
                "The reserved items have been released."
              ) : (
                "Payment processing. The order is marked paid as soon as Stripe confirms it."
              )}
            </p>
            <StatusBadge status={order.status} />
          </div>
          {pending ? (
            <Button asChild variant="outline" className="h-11 rounded-md px-5">
              <Link href={selfPath}>
                <RefreshCw aria-hidden="true" />
                Refresh status
              </Link>
            </Button>
          ) : null}
        </header>

        <OrderProgress status={order.status} />

        <section
          aria-labelledby="next-steps-heading"
          className="rounded-lg bg-muted/50 p-5 sm:p-6"
        >
          <h2 id="next-steps-heading" className="text-base font-semibold">
            What happens next
          </h2>
          <ol className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            {nextSteps.map((step, index) => (
              <li key={step} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background"
                >
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="summary-heading"
          className="rounded-lg border bg-card p-5 sm:p-6"
        >
          <h2
            id="summary-heading"
            className="mb-5 text-lg font-semibold tracking-tight"
          >
            Order summary
          </h2>
          <OrderItems
            items={order.items}
            totalMinor={order.totalMinor}
            currency={order.currency}
            images={images}
          />
        </section>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
          <Button asChild variant="outline" className="h-11 rounded-md px-6">
            <Link href="/products">Continue shopping</Link>
          </Button>
          <Button asChild className="h-11 rounded-md px-6">
            <Link href={`/orders/${order.id}`}>
              View order details
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </article>
    </Container>
  );
}
