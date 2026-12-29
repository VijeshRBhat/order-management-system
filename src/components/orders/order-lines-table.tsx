import { formatMoney } from "@/domain/money";
import type { OrderLine } from "@/domain/types";

/** Snapshotted order lines (name and unit price as charged) with the order total. */
export function OrderLinesTable({
  items,
  totalMinor,
  currency,
}: {
  items: OrderLine[];
  totalMinor: number;
  currency: string;
}) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="sr-only">Items in this order</caption>
      <thead className="border-b border-zinc-200 text-zinc-600">
        <tr>
          <th scope="col" className="py-2 pr-4 font-medium">
            Item
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-medium">
            Unit price
          </th>
          <th scope="col" className="py-2 pr-4 text-right font-medium">
            Qty
          </th>
          <th scope="col" className="py-2 text-right font-medium">
            Line total
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-zinc-100">
        {items.map((item) => (
          <tr key={item.productId}>
            <th scope="row" className="py-2 pr-4 font-normal text-zinc-900">
              {item.name}
              <span className="block text-xs text-zinc-500">SKU {item.sku}</span>
            </th>
            <td className="py-2 pr-4 text-right">{formatMoney(item.unitPriceMinor, currency)}</td>
            <td className="py-2 pr-4 text-right">{item.quantity}</td>
            <td className="py-2 text-right">{formatMoney(item.lineTotalMinor, currency)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot className="border-t border-zinc-200">
        <tr>
          <th scope="row" colSpan={3} className="py-2 pr-4 text-right font-semibold">
            Total
          </th>
          <td className="py-2 text-right font-semibold">{formatMoney(totalMinor, currency)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
