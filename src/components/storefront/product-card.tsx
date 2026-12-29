import Link from "next/link";
import type { StorefrontProduct } from "@/domain/types";
import { AvailabilityNote } from "@/components/storefront/availability-note";
import { Price } from "@/components/storefront/price";
import { ProductMedia } from "@/components/storefront/product-media";
import { QuickAddButton } from "@/components/storefront/quick-add-button";
import { cn } from "@/lib/utils";

interface ProductCardProps {
  product: StorefrontProduct;
  /** Load the image eagerly (first row above the fold). */
  priority?: boolean;
}

/**
 * Image-led product tile. The whole card links to the product page (stretched
 * link, one tab stop); the quick-add button sits above the link layer.
 */
export function ProductCard({ product, priority = false }: ProductCardProps) {
  const soldOut = product.available <= 0;
  const href = `/products/${product.id}`;

  return (
    <article className="group relative flex w-full flex-col">
      <div className="relative">
        <ProductMedia
          src={product.imageUrl}
          alt={product.name}
          sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
          priority={priority}
          zoom={!soldOut}
          imageClassName={cn(soldOut && "opacity-60 grayscale")}
        />
        {soldOut ? (
          <span className="absolute top-3 left-3 rounded-full bg-background/95 px-2.5 py-1 text-[11px] font-medium tracking-wide uppercase shadow-soft">
            Sold out
          </span>
        ) : null}
        {/* Quick add: always visible on touch screens; revealed on hover or keyboard focus with a fine pointer. */}
        {!soldOut ? (
          <div className="absolute inset-x-3 bottom-3 z-10 transition-[opacity,translate] duration-300 pointer-fine:translate-y-2 pointer-fine:opacity-0 pointer-fine:group-focus-within:translate-y-0 pointer-fine:group-focus-within:opacity-100 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100">
            <QuickAddButton productId={product.id} productName={product.name} available={product.available} />
          </div>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-1 pt-3">
        {product.category ? <p className="text-xs text-muted-foreground">{product.category.name}</p> : null}
        <div className="flex items-start justify-between gap-3">
          <h3 className={cn("text-sm leading-snug font-medium sm:text-[0.95rem]", soldOut && "text-muted-foreground")}>
            <Link
              href={href}
              className="rounded-sm underline-offset-4 outline-none group-hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {/* Stretched link: the whole card is clickable. */}
              <span aria-hidden="true" className="absolute inset-0" />
              {product.name}
            </Link>
          </h3>
          <Price amountMinor={product.priceMinor} currency={product.currency} className="shrink-0 text-sm sm:text-[0.95rem]" />
        </div>
        <AvailabilityNote available={product.available} />
      </div>
    </article>
  );
}

/** Same footprint as ProductCard, for loading states. */
export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true" className="flex w-full flex-col">
      <div className="aspect-[4/5] w-full animate-pulse rounded-md bg-muted" />
      <div className="flex flex-col gap-2 pt-3">
        <div className="h-3 w-16 animate-pulse rounded bg-muted" />
        <div className="flex justify-between gap-3">
          <div className="h-4 w-3/5 animate-pulse rounded bg-muted" />
          <div className="h-4 w-12 animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  );
}
