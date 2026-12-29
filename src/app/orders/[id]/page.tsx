import { ArrowLeft, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { abandonCheckoutAction, resumeCheckoutAction } from "@/app/checkout/actions";
import { formatDateTime } from "@/domain/datetime";
import { isId } from "@/domain/ids";
import { Container } from "@/components/layout/container";
import { OrderItems } from "@/components/orders/order-items";
import { OrderProgress } from "@/components/orders/order-progress";
import { PendingOrderActions } from "@/components/orders/pending-order-actions";
import { StatusBadge } from "@/components/orders/status-badge";
import { StatusTimeline } from "@/components/orders/status-timeline";
import { requireUserPage } from "@/lib/auth/session";
import { CustomerOrderRepository } from "@/repositories/customer-order-repository";
import { loadLineImages } from "../_lib/line-images";

export const metadata: Metadata = { title: "Order details" };

type PageProps = { params: Promise<{ id: string }> };

const CARD = "rounded-lg border bg-card p-5 sm:p-6";

export default async function OrderDetailPage({ params }: PageProps) {
  const { id } = await params;
  const { user, supabase } = await requireUserPage(`/orders/${encodeURIComponent(id)}`);
  if (!isId(id)) notFound();

  const order = await new CustomerOrderRepository(supabase).getForUser(user.id, id);
  if (!order) notFound();
  const images = await loadLineImages(supabase, order.items);
  const shortId = order.id.slice(0, 8);

  return (
    <Container className="py-8 sm:py-12">
      <article aria-labelledby="order-heading" className="flex flex-col gap-8">
        <Link
          href="/orders"
          className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          All orders
        </Link>

        <header className="flex flex-col gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-2">
              <h1 id="order-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
                Order <span className="font-mono">#{shortId}</span>
              </h1>
              <p className="text-sm text-muted-foreground">
                Placed <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
                {" · "}
                {order.customerEmail}
              </p>
            </div>
            <StatusBadge status={order.status} />
          </div>
          <OrderProgress status={order.status} />
        </header>

        {order.status === "pending_payment" ? (
          <div className="flex flex-col gap-4 rounded-lg border border-warning/40 bg-warning/10 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className="flex items-start gap-2.5 text-sm text-warning-foreground">
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                <span className="font-semibold">Awaiting payment.</span> Your items are reserved until{" "}
                <time dateTime={order.reservationExpiresAt}>
                  {formatDateTime(order.reservationExpiresAt)}
                </time>
                ; after that the order is cancelled automatically.
              </span>
            </p>
            <PendingOrderActions
              orderId={order.id}
              resumeCheckout={resumeCheckoutAction}
              cancelOrder={abandonCheckoutAction}
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section aria-labelledby="items-heading" className={CARD}>
            <h2 id="items-heading" className="mb-5 text-lg font-semibold tracking-tight">
              Items
            </h2>
            <OrderItems
              items={order.items}
              totalMinor={order.totalMinor}
              currency={order.currency}
              images={images}
            />
          </section>
          <section aria-labelledby="history-heading" className={CARD}>
            <h2 id="history-heading" className="mb-5 text-lg font-semibold tracking-tight">
              Status history
            </h2>
            <StatusTimeline history={order.history} />
          </section>
        </div>
      </article>
    </Container>
  );
}
