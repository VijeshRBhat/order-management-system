import { Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDateTime } from "@/domain/datetime";
import { isId } from "@/domain/ids";
import { formatMoney } from "@/domain/money";
import { OrderStateMachine } from "@/domain/order-status";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminOrderRepository } from "@/repositories/admin-order-repository";
import { AdminCard } from "@/components/admin/admin-card";
import { CopyButton } from "@/components/admin/copy-button";
import { OrderActions } from "@/components/admin/order-actions";
import { PageHeader } from "@/components/admin/page-header";
import { StripeEventsTable } from "@/components/admin/stripe-events-table";
import { StatusBadge } from "@/components/orders/status-badge";
import { StatusTimeline } from "@/components/orders/status-timeline";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { cancelOrderAction, fulfilOrderAction, refundOrderAction } from "../actions";

export const metadata: Metadata = { title: "Order" };

function Reference({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:gap-4">
      <dt className="text-sm text-muted-foreground sm:w-40 sm:shrink-0">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center gap-1">
        {value ? (
          <>
            <code className="min-w-0 truncate rounded-md bg-muted px-2 py-1 font-mono text-xs" title={value}>
              {value}
            </code>
            <CopyButton value={value} label={label} />
          </>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        )}
      </dd>
    </div>
  );
}

const HEAD = "text-xs font-medium tracking-wide text-muted-foreground uppercase";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireAdminPage(`/admin/orders/${id}`);
  if (!isId(id)) notFound();

  const order = await new AdminOrderRepository(supabase).findById(id);
  if (!order) notFound();

  const adminTransitions = OrderStateMachine.adminTransitionsFrom(order.status);
  const refundPending = order.status === "paid" && order.refundRequestedAt !== null;
  // A request recorded without a refund id means the Stripe call failed: allow a retry.
  const canRefund =
    OrderStateMachine.canRefund(order.status) &&
    order.stripePaymentIntentId !== null &&
    order.stripeRefundId === null;

  return (
    <>
      <PageHeader
        back={{ href: "/admin/orders", label: "All orders" }}
        title={
          <>
            Order <span className="font-mono text-xl font-medium text-muted-foreground sm:text-2xl">{order.id.slice(0, 8)}</span>
          </>
        }
        meta={<StatusBadge status={order.status} />}
        description={
          <>
            Placed <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time> by{" "}
            <span className="font-medium text-foreground">{order.customerEmail}</span>
            {order.status === "pending_payment" ? (
              <> · reservation expires {formatDateTime(order.reservationExpiresAt)}</>
            ) : null}
            <span className="mt-1 flex items-center gap-1 font-mono text-xs">
              <span className="sr-only">Full order ID: </span>
              {order.id}
              <CopyButton value={order.id} label="Order ID" />
            </span>
          </>
        }
      />
      {refundPending ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning-foreground"
        >
          <Clock aria-hidden="true" className="size-4 shrink-0" />
          Refund requested, awaiting Stripe confirmation.
        </p>
      ) : null}

      <div className="grid animate-fade-up grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" style={{ animationDelay: "80ms" }}>
        <div className="space-y-6">
          <AdminCard title="Items" description={`${order.items.length} ${order.items.length === 1 ? "product" : "products"} in this order.`}>
            <Table>
              <caption className="sr-only">Order items</caption>
              <TableHeader className="bg-muted/40">
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className={cn(HEAD, "pl-5")}>Product</TableHead>
                  <TableHead scope="col" className={HEAD}>SKU</TableHead>
                  <TableHead scope="col" className={cn(HEAD, "text-right")}>Unit price</TableHead>
                  <TableHead scope="col" className={cn(HEAD, "text-right")}>Qty</TableHead>
                  <TableHead scope="col" className={cn(HEAD, "pr-5 text-right")}>Line total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.items.map((item) => (
                  <TableRow key={item.productId}>
                    <th scope="row" className="py-3 pr-2 pl-5 text-left font-medium whitespace-nowrap">
                      <Link
                        href={`/admin/products/${item.productId}`}
                        className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        {item.name}
                      </Link>
                    </th>
                    <TableCell className="py-3 font-mono text-xs text-muted-foreground">{item.sku}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">
                      {formatMoney(item.unitPriceMinor, order.currency)}
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{item.quantity}</TableCell>
                    <TableCell className="py-3 pr-5 text-right font-medium tabular-nums">
                      {formatMoney(item.lineTotalMinor, order.currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter className="bg-muted/30">
                <TableRow className="hover:bg-transparent">
                  <th scope="row" colSpan={4} className="py-3 pr-2 pl-5 text-right font-semibold">
                    Total
                  </th>
                  <TableCell className="py-3 pr-5 text-right text-base font-semibold tabular-nums">
                    {formatMoney(order.totalMinor, order.currency)}
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </AdminCard>
          <AdminCard title="Payment" description="Stripe references for this order.">
            <dl className="divide-y">
              <Reference label="Checkout session" value={order.stripeCheckoutSessionId} />
              <Reference label="Payment intent" value={order.stripePaymentIntentId} />
              <Reference label="Refund" value={order.stripeRefundId} />
            </dl>
            <h3 className="border-t bg-muted/20 px-5 pt-4 pb-2 text-sm font-semibold">Stripe events</h3>
            <StripeEventsTable events={order.stripeEvents} />
          </AdminCard>
        </div>
        <div className="space-y-6">
          <AdminCard title="Actions">
            <div className="p-5">
              <OrderActions
                key={`${order.status}:${order.refundRequestedAt ?? ""}:${order.stripeRefundId ?? ""}`}
                fulfil={
                  adminTransitions.includes("fulfilled") && !refundPending
                    ? fulfilOrderAction.bind(null, order.id)
                    : null
                }
                cancel={adminTransitions.includes("cancelled") ? cancelOrderAction.bind(null, order.id) : null}
                refund={canRefund ? refundOrderAction.bind(null, order.id) : null}
              />
            </div>
          </AdminCard>
          <AdminCard title="Timeline">
            <div className="p-5">
              <StatusTimeline history={order.history} showNotes />
            </div>
          </AdminCard>
        </div>
      </div>
    </>
  );
}
