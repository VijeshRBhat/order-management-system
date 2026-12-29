import type { Metadata } from "next";
import Link from "next/link";
import { formatDateTime } from "@/domain/datetime";
import { StatusBadge } from "@/components/orders/status-badge";
import { formatMoney } from "@/domain/money";
import { requireUserPage } from "@/lib/auth/session";
import { CustomerOrderRepository } from "@/repositories/customer-order-repository";

export const metadata: Metadata = { title: "My orders" };

export default async function MyOrdersPage() {
  const { user, supabase } = await requireUserPage("/orders");
  const orders = await new CustomerOrderRepository(supabase).listForUser(user.id);

  return (
    <section aria-labelledby="orders-heading" className="flex flex-col gap-6">
      <h1 id="orders-heading" className="text-2xl font-semibold text-zinc-900">
        My orders
      </h1>
      {orders.length === 0 ? (
        <p className="text-zinc-700">
          You have no orders yet.{" "}
          <Link
            href="/"
            className="font-medium underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
          >
            Browse products
          </Link>
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Your orders, newest first</caption>
            <thead className="border-b border-zinc-200 text-zinc-600">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Order
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Placed
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {orders.map((order) => (
                <tr key={order.id}>
                  <th scope="row" className="px-4 py-3 font-normal">
                    <Link
                      href={`/orders/${order.id}`}
                      className="font-mono font-medium text-zinc-900 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
                    >
                      <span className="sr-only">Order </span>#{order.id.slice(0, 8)}
                    </Link>
                  </th>
                  <td className="px-4 py-3 text-zinc-700">
                    <time dateTime={order.createdAt}>
                      {formatDateTime(order.createdAt)}
                    </time>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={order.status} />
                  </td>
                  <td className="px-4 py-3 text-right font-medium">
                    {formatMoney(order.totalMinor, order.currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
