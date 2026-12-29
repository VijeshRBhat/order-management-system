import type { OrderStatus } from "@/lib/database.types";
import { ORDER_STATUS_LABELS } from "@/domain/order-status";

const STYLES: Record<OrderStatus, string> = {
  pending_payment: "bg-amber-100 text-amber-900 ring-amber-300",
  paid: "bg-emerald-100 text-emerald-900 ring-emerald-300",
  fulfilled: "bg-sky-100 text-sky-900 ring-sky-300",
  cancelled: "bg-zinc-100 text-zinc-800 ring-zinc-300",
  refunded: "bg-violet-100 text-violet-900 ring-violet-300",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status]}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
