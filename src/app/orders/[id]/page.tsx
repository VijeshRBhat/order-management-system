import { CalendarDays, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { abandonCheckoutAction, resumeCheckoutAction } from "@/app/checkout/actions";
import { formatDateTime } from "@/domain/datetime";
import { isId } from "@/domain/ids";
import { Container } from "@/components/layout/container";
import { OrderLinesTable } from "@/components/orders/order-lines-table";
import { PendingOrderActions } from "@/components/orders/pending-order-actions";
import { StatusBadge } from "@/components/orders/status-badge";
import { StatusTimeline } from "@/components/orders/status-timeline";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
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
    <Container className="py-10 sm:py-14">
      <article aria-labelledby="order-heading" className="flex flex-col gap-8">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/orders">My orders</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="font-mono">#{order.id.slice(0, 8)}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <header className="flex flex-col gap-3 animate-fade-up">
          <div className="flex flex-wrap items-center gap-3">
            <h1 id="order-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Order <span className="font-mono">#{order.id.slice(0, 8)}</span>
            </h1>
            <StatusBadge status={order.status} />
          </div>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <CalendarDays className="size-4" aria-hidden="true" />
            Placed <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
          </p>
        </header>

        {order.status === "pending_payment" ? (
          <div className="flex flex-col gap-4 rounded-2xl border border-warning/30 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p role="status" className="flex items-start gap-2.5 text-sm text-warning-foreground">
              <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>
                Awaiting payment. Your items are reserved until{" "}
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

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section
            aria-labelledby="items-heading"
            className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6"
          >
            <h2 id="items-heading" className="mb-4 text-lg font-semibold tracking-tight">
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
            className="rounded-2xl border bg-card p-5 shadow-soft sm:p-6"
          >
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
