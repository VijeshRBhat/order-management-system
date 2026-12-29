import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDateTime } from "@/domain/datetime";
import { isId } from "@/domain/ids";
import { formatMoney } from "@/domain/money";
import { OrderStateMachine } from "@/domain/order-status";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminOrderRepository } from "@/repositories/admin-order-repository";
import { OrderActions } from "@/components/admin/order-actions";
import { StripeEventsTable } from "@/components/admin/stripe-events-table";
import { StatusBadge } from "@/components/orders/status-badge";
import { StatusTimeline } from "@/components/orders/status-timeline";
import { cancelOrderAction, fulfilOrderAction, refundOrderAction } from "../actions";

export const metadata: Metadata = { title: "Order" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = `section-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-lg border border-zinc-200 bg-white p-6">
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Reference({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-2">
      <dt className="text-zinc-600">{label}</dt>
      <dd className="font-mono text-xs break-all text-zinc-900">{value ?? "—"}</dd>
    </div>
  );
}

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
    <div className="space-y-6">
      <Link
        href="/admin/orders"
        className="text-sm text-zinc-700 underline underline-offset-2 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
      >
        ← All orders
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          Order <span className="font-mono text-lg">{order.id}</span>
        </h1>
        <StatusBadge status={order.status} />
      </div>
      <p className="text-sm text-zinc-700">
        Placed {formatDateTime(order.createdAt)} by <span className="font-medium">{order.customerEmail}</span>
        {order.status === "pending_payment" ? <> · reservation expires {formatDateTime(order.reservationExpiresAt)}</> : null}
      </p>
      {refundPending ? (
        <p role="status" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Refund requested, awaiting Stripe confirmation.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <Section title="Items">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-zinc-200 text-sm">
                <caption className="sr-only">Order items</caption>
                <thead className="text-left text-zinc-700">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-medium">Product</th>
                    <th scope="col" className="py-2 pr-4 font-medium">SKU</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">Unit price</th>
                    <th scope="col" className="py-2 pr-4 text-right font-medium">Qty</th>
                    <th scope="col" className="py-2 text-right font-medium">Line total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {order.items.map((item) => (
                    <tr key={item.productId}>
                      <th scope="row" className="py-2 pr-4 text-left font-normal">
                        <Link
                          href={`/admin/products/${item.productId}`}
                          className="underline-offset-2 hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
                        >
                          {item.name}
                        </Link>
                      </th>
                      <td className="py-2 pr-4 font-mono text-xs">{item.sku}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {formatMoney(item.unitPriceMinor, order.currency)}
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums">{item.quantity}</td>
                      <td className="py-2 text-right tabular-nums">
                        {formatMoney(item.lineTotalMinor, order.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={4} className="pt-3 pr-4 text-right font-semibold">
                      Total
                    </th>
                    <td className="pt-3 text-right font-semibold tabular-nums">
                      {formatMoney(order.totalMinor, order.currency)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Section>
          <Section title="Payment">
            <dl className="space-y-2 text-sm">
              <Reference label="Checkout session" value={order.stripeCheckoutSessionId} />
              <Reference label="Payment intent" value={order.stripePaymentIntentId} />
              <Reference label="Refund" value={order.stripeRefundId} />
            </dl>
            <h3 className="text-sm font-semibold text-zinc-800">Stripe events</h3>
            <StripeEventsTable events={order.stripeEvents} />
          </Section>
        </div>
        <div className="space-y-6">
          <Section title="Actions">
            <OrderActions
              fulfil={
                adminTransitions.includes("fulfilled") && !refundPending
                  ? fulfilOrderAction.bind(null, order.id)
                  : null
              }
              cancel={adminTransitions.includes("cancelled") ? cancelOrderAction.bind(null, order.id) : null}
              refund={canRefund ? refundOrderAction.bind(null, order.id) : null}
            />
          </Section>
          <Section title="Timeline">
            <StatusTimeline history={order.history} showNotes />
          </Section>
        </div>
      </div>
    </div>
  );
}
