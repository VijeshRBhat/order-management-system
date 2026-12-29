import Link from "next/link";
import type { OrderLine } from "@/domain/types";
import { Price } from "@/components/storefront/price";
import { ProductMedia } from "@/components/storefront/product-media";

/**
 * Snapshotted order lines (name and unit price as charged) with thumbnails and
 * the order total. `images` maps product id to its current catalogue image;
 * missing entries render a placeholder.
 */
export function OrderItems({
  items,
  totalMinor,
  currency,
  images = {},
}: {
  items: readonly OrderLine[];
  totalMinor: number;
  currency: string;
  images?: Readonly<Record<string, string | null>>;
}) {
  const units = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="flex flex-col">
      <ul className="flex flex-col divide-y" aria-label="Items in this order">
        {items.map((item) => {
          const image = images[item.productId];
          return (
            <li key={item.productId} className="flex gap-4 py-4 first:pt-0">
              <div className="relative w-16 shrink-0 sm:w-20">
                <ProductMedia src={image ?? null} alt="" aspect="square" sizes="80px" />
                <span className="absolute -top-2 -right-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-foreground px-1.5 text-[11px] font-semibold text-background tabular-nums">
                  <span className="sr-only">Quantity </span>
                  {item.quantity}
                </span>
              </div>
              <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-0.5">
                  {image !== undefined ? (
                    <Link
                      href={`/products/${item.productId}`}
                      className="rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {item.name}
                    </Link>
                  ) : (
                    <span className="font-medium">{item.name}</span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    SKU <span className="font-mono">{item.sku}</span>
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {item.quantity} ×{" "}
                    <Price amountMinor={item.unitPriceMinor} currency={currency} className="font-normal" />
                  </span>
                </div>
                <Price amountMinor={item.lineTotalMinor} currency={currency} className="shrink-0" />
              </div>
            </li>
          );
        })}
      </ul>
      <dl className="mt-2 flex flex-col gap-2 border-t pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">
            Subtotal ({units} {units === 1 ? "item" : "items"})
          </dt>
          <dd>
            <Price amountMinor={totalMinor} currency={currency} />
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Tax and shipping</dt>
          <dd className="text-muted-foreground">Not charged in this demo</dd>
        </div>
        <div className="flex items-baseline justify-between border-t pt-3">
          <dt className="font-semibold">Total</dt>
          <dd>
            <Price amountMinor={totalMinor} currency={currency} className="text-lg font-semibold" />
          </dd>
        </div>
      </dl>
    </div>
  );
}
