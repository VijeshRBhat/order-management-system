import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDateTime } from "@/domain/datetime";
import { isId } from "@/domain/ids";
import { OrderLinesTable } from "@/components/orders/order-lines-table";
import { StatusBadge } from "@/components/orders/status-badge";
import { StatusTimeline } from "@/components/orders/status-timeline";
import { requireUserPage } from "@/lib/auth/session";
import { CustomerOrderRepository } from "@/repositories/customer-order-repository";

export const metadata: Metadata = { title: "Order details" };

type PageProps = { params: Promise<{ id: string }> };

export default async function OrderDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { user, supabase } = await requireUserPage(`/orders/${encodeURIComponent(id)}`);
  if (!isId(id)) notFound();

  const order = await new CustomerOrderRepository(supabase).getForUser(user.id, id);
  if (!order) notFound();

  return (
    <article aria-labelledby="order-heading" className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb">
        <Link
          href="/orders"
          className="text-sm text-zinc-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
        >
          ← My orders
        </Link>
      </nav>
      <header className="flex flex-wrap items-center gap-3">
        <h1 id="order-heading" className="text-2xl font-semibold text-zinc-900">
          Order <span className="font-mono">#{order.id.slice(0, 8)}</span>
        </h1>
        <StatusBadge status={order.status} />
      </header>
      <p className="text-sm text-zinc-600">
        Placed{" "}
        <time dateTime={order.createdAt}>
          {formatDateTime(order.createdAt)}
        </time>
      </p>
      {order.status === "pending_payment" ? (
        <p role="status" className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Awaiting payment. Your items are reserved until{" "}
          <time dateTime={order.reservationExpiresAt}>
            {formatDateTime(order.reservationExpiresAt)}
          </time>
          ; after that the order is cancelled automatically.
        </p>
      ) : null}
      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <section
          aria-labelledby="items-heading"
          className="rounded-xl border border-zinc-200 bg-white p-4"
        >
          <h2 id="items-heading" className="mb-3 text-lg font-semibold">
            Items
          </h2>
          <OrderLinesTable
            items={order.items}
            totalMinor={order.totalMinor}
            currency={order.currency}
          />
        </section>
        <section
          aria-labelledby="history-heading"
          className="rounded-xl border border-zinc-200 bg-white p-4"
        >
          <h2 id="history-heading" className="mb-3 text-lg font-semibold">
            Status history
          </h2>
          <StatusTimeline history={order.history} />
        </section>
      </div>
    </article>
  );
}
