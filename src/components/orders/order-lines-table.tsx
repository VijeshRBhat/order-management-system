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
    <div className="-mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[18rem] text-left text-sm">
        <caption className="sr-only">Items in this order</caption>
        <thead className="text-xs tracking-wide whitespace-nowrap text-muted-foreground uppercase">
          <tr className="border-b">
            <th scope="col" className="py-2.5 pr-3 sm:pr-4 font-medium">
              Item
            </th>
            <th scope="col" className="py-2.5 pr-3 sm:pr-4 text-right font-medium">
              Unit price
            </th>
            <th scope="col" className="py-2.5 pr-3 sm:pr-4 text-right font-medium">
              Qty
            </th>
            <th scope="col" className="py-2.5 text-right font-medium">
              Line total
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((item) => (
            <tr key={item.productId} className="transition-colors hover:bg-muted/40">
              <th scope="row" className="py-3 pr-3 sm:pr-4 font-medium text-foreground">
                {item.name}
                <span className="mt-0.5 block font-mono text-xs font-normal text-muted-foreground">
                  SKU {item.sku}
                </span>
              </th>
              <td className="py-3 pr-3 sm:pr-4 text-right text-muted-foreground tabular-nums">
                {formatMoney(item.unitPriceMinor, currency)}
              </td>
              <td className="py-3 pr-3 sm:pr-4 text-right tabular-nums">{item.quantity}</td>
              <td className="py-3 text-right font-medium tabular-nums">
                {formatMoney(item.lineTotalMinor, currency)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t">
          <tr>
            <th scope="row" colSpan={3} className="pt-4 pr-3 sm:pr-4 text-right font-semibold">
              Total
            </th>
            <td className="pt-4 text-right text-base font-semibold tabular-nums">
              {formatMoney(totalMinor, currency)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
