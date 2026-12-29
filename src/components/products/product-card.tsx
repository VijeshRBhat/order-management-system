import Link from "next/link";
import { formatMoney } from "@/domain/money";
import type { StorefrontProduct } from "@/domain/types";
import { AvailabilityBadge } from "@/components/products/availability-badge";
import { ProductImage } from "@/components/products/product-image";

export function ProductCard({
  product,
  priority = false,
}: {
  product: StorefrontProduct;
  priority?: boolean;
}) {
  return (
    <article className="group relative flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3 shadow-sm focus-within:ring-2 focus-within:ring-zinc-900">
      <ProductImage
        src={product.imageUrl}
        alt={product.name}
        sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        priority={priority}
      />
      <div className="flex flex-1 flex-col gap-2">
        <h2 className="text-base font-semibold text-zinc-900">
          <Link href={`/products/${product.id}`} className="focus-visible:outline-none">
            {/* Stretched link: the whole card is clickable, one tab stop. */}
            <span aria-hidden="true" className="absolute inset-0" />
            {product.name}
          </Link>
        </h2>
        <div className="mt-auto flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-zinc-900">
            {formatMoney(product.priceMinor, product.currency)}
          </p>
          <AvailabilityBadge available={product.available} />
        </div>
      </div>
    </article>
  );
}
