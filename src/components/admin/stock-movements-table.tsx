import Link from "next/link";
import { formatDateTime } from "@/domain/datetime";
import { isId } from "@/domain/ids";
import type { StockMovementReason } from "@/lib/database.types";
import type { StockMovement } from "@/repositories/admin-product-repository";

const REASON_LABELS: Record<StockMovementReason, string> = {
  initial_stock: "Initial stock",
  admin_adjustment: "Admin adjustment",
  order_reserved: "Reserved by order",
  order_released: "Released by order",
};

function isOrderMovement(reason: StockMovementReason): boolean {
  return reason === "order_reserved" || reason === "order_released";
}

/** Recent entries from the append-only stock movement log. */
export function StockMovementsTable({ movements }: { movements: StockMovement[] }) {
  if (movements.length === 0) {
    return <p className="text-sm text-zinc-600">No stock movements recorded.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-zinc-200">
      <table className="min-w-full divide-y divide-zinc-200 text-sm">
        <caption className="sr-only">Recent stock movements</caption>
        <thead className="bg-zinc-50 text-left text-zinc-700">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">When (UTC)</th>
            <th scope="col" className="px-4 py-2 font-medium">Type</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Change</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">On hand after</th>
            <th scope="col" className="px-4 py-2 font-medium">Reason / note</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 bg-white">
          {movements.map((movement) => (
            <tr key={movement.id}>
              <td className="px-4 py-2 whitespace-nowrap text-zinc-700">
                <time dateTime={movement.createdAt}>
                  {formatDateTime(movement.createdAt)}
                </time>
              </td>
              <td className="px-4 py-2">{REASON_LABELS[movement.reason]}</td>
              <td
                className={`px-4 py-2 text-right tabular-nums ${movement.delta < 0 ? "text-red-700" : "text-emerald-800"}`}
              >
                {movement.delta > 0 ? `+${movement.delta}` : movement.delta}
              </td>
              <td className="px-4 py-2 text-right tabular-nums">{movement.onHandAfter}</td>
              <td className="px-4 py-2 text-zinc-700">
                {isOrderMovement(movement.reason) && movement.reference && isId(movement.reference) ? (
                  <Link
                    href={`/admin/orders/${movement.reference}`}
                    className="font-mono text-xs underline underline-offset-2 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
                  >
                    Order {movement.reference.slice(0, 8)}
                  </Link>
                ) : (
                  movement.note
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
