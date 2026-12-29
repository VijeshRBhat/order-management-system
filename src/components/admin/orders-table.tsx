import Link from "next/link";
import { formatDateTime } from "@/domain/datetime";
import { formatMoney } from "@/domain/money";
import type { OrderSummary } from "@/domain/types";
import { StatusBadge } from "@/components/orders/status-badge";

export function OrdersTable({ orders }: { orders: OrderSummary[] }) {
  if (orders.length === 0) {
    return <p className="text-sm text-zinc-600">No orders match these filters.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-zinc-200">
      <table className="min-w-full divide-y divide-zinc-200 text-sm">
        <caption className="sr-only">Orders</caption>
        <thead className="bg-zinc-50 text-left text-zinc-700">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Order</th>
            <th scope="col" className="px-4 py-2 font-medium">Placed (UTC)</th>
            <th scope="col" className="px-4 py-2 font-medium">Customer</th>
            <th scope="col" className="px-4 py-2 font-medium">Status</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 bg-white">
          {orders.map((order) => (
            <tr key={order.id}>
              <th scope="row" className="px-4 py-2 text-left font-medium">
                <Link
                  href={`/admin/orders/${order.id}`}
                  className="font-mono text-xs text-zinc-900 underline underline-offset-2 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
                >
                  <span className="sr-only">Order </span>
                  {order.id.slice(0, 8)}
                </Link>
              </th>
              <td className="px-4 py-2 whitespace-nowrap text-zinc-700">
                <time dateTime={order.createdAt}>
                  {formatDateTime(order.createdAt)}
                </time>
              </td>
              <td className="px-4 py-2 text-zinc-800">{order.customerEmail}</td>
              <td className="px-4 py-2">
                <StatusBadge status={order.status} />
              </td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatMoney(order.totalMinor, order.currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
