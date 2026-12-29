import { ChevronRight, Inbox } from "lucide-react";
import Link from "next/link";
import { formatDateTime } from "@/domain/datetime";
import { formatMoney } from "@/domain/money";
import type { OrderSummary } from "@/domain/types";
import { EmptyState } from "@/components/admin/empty-state";
import { StatusBadge } from "@/components/orders/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

/**
 * Order list. The order id link stretches over its row (::after), so the whole
 * row is clickable while keeping a single focusable link per order.
 */
export function OrdersTable({ orders, filtered }: { orders: OrderSummary[]; filtered: boolean }) {
  if (orders.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title={filtered ? "No orders match these filters" : "No orders yet"}
        description={
          filtered
            ? "Try another status, or search by a full order ID or part of an email."
            : "Orders appear here as soon as customers check out."
        }
        action={
          filtered ? (
            <Button asChild variant="outline">
              <Link href="/admin/orders">Clear filters</Link>
            </Button>
          ) : null
        }
      />
    );
  }

  return (
    <Table>
      <caption className="sr-only">Orders</caption>
      <TableHeader className="bg-muted/40">
        <TableRow className="hover:bg-transparent">
          <TableHead scope="col" className="pl-5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Order
          </TableHead>
          <TableHead scope="col" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Customer
          </TableHead>
          <TableHead scope="col" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Placed (UTC)
          </TableHead>
          <TableHead scope="col" className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Status
          </TableHead>
          <TableHead
            scope="col"
            className="pr-5 text-right text-xs font-medium tracking-wide text-muted-foreground uppercase"
          >
            Total
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id} className="group relative">
            <th scope="row" className="py-3 pr-2 pl-5 text-left font-medium whitespace-nowrap">
              <Link
                href={`/admin/orders/${order.id}`}
                className="rounded font-mono text-xs text-foreground outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
              >
                <span className="sr-only">Order </span>
                {order.id.slice(0, 8)}
              </Link>
            </th>
            <TableCell className="max-w-64 truncate py-3 text-foreground">{order.customerEmail}</TableCell>
            <TableCell className="py-3 text-muted-foreground">
              <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
            </TableCell>
            <TableCell className="py-3">
              <StatusBadge status={order.status} />
            </TableCell>
            <TableCell className="py-3 pr-5 text-right font-medium tabular-nums">
              {/* The hover chevron sits in the cell padding so totals align with the header. */}
              <span className="relative inline-flex items-center">
                {formatMoney(order.totalMinor, order.currency)}
                <ChevronRight
                  aria-hidden="true"
                  className="absolute top-1/2 left-full ml-0.5 size-4 -translate-x-1 -translate-y-1/2 text-muted-foreground opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100"
                />
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
