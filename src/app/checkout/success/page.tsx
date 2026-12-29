import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isId } from "@/domain/ids";
import { ClearCart } from "@/components/cart/clear-cart";
import { OrderLinesTable } from "@/components/orders/order-lines-table";
import { StatusBadge } from "@/components/orders/status-badge";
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

  return (
    <article aria-labelledby="confirmation-heading" className="flex flex-col gap-6">
      {paid ? <ClearCart /> : null}
      <header className="flex flex-wrap items-center gap-3">
        <h1 id="confirmation-heading" className="text-2xl font-semibold text-zinc-900">
          {paid
            ? "Thank you — your order is confirmed"
            : order.status === "cancelled"
              ? "Order cancelled"
              : "Payment processing"}
        </h1>
        <StatusBadge status={order.status} />
      </header>

      {order.status === "pending_payment" ? (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <p>
            Payment processing — confirmation arrives from Stripe. This usually takes a few seconds.
          </p>
          <Link
            href={selfPath}
            className="w-fit font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-900"
          >
            Refresh status
          </Link>
        </div>
      ) : null}
      {order.status === "cancelled" ? (
        <p role="status" className="rounded-md bg-zinc-100 px-4 py-3 text-sm text-zinc-800">
          This order was cancelled and was not charged. Your cart has been kept so you can try
          again.
        </p>
      ) : null}
      {paid ? (
        <p className="text-sm text-zinc-700">
          Payment received for the account{" "}
          <span className="font-medium">{order.customerEmail}</span>. You can track this order in My
          orders.
        </p>
      ) : null}

      <section
        aria-labelledby="summary-heading"
        className="rounded-xl border border-zinc-200 bg-white p-4"
      >
        <h2 id="summary-heading" className="mb-3 text-lg font-semibold">
          Order <span className="font-mono">#{order.id.slice(0, 8)}</span>
        </h2>
        <OrderLinesTable
          items={order.items}
          totalMinor={order.totalMinor}
          currency={order.currency}
        />
      </section>

      <div className="flex gap-4 text-sm">
        <Link
          href={`/orders/${order.id}`}
          className="font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
        >
          View order details
        </Link>
        <Link
          href="/"
          className="font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
        >
          Continue shopping
        </Link>
      </div>
    </article>
  );
}
