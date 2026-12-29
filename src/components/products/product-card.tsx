import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { formatMoney } from "@/domain/money";
import type { StorefrontProduct } from "@/domain/types";
import { AvailabilityBadge } from "@/components/products/availability-badge";
import { ProductImage } from "@/components/products/product-image";
import { cn } from "@/lib/utils";

export function ProductCard({
  product,
  priority = false,
}: {
  product: StorefrontProduct;
  priority?: boolean;
}) {
  const soldOut = product.available <= 0;

  return (
    <article
      className={cn(
        "group relative flex w-full flex-col rounded-2xl border bg-card p-2 text-card-foreground shadow-soft",
        "transition-[translate,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-foreground/10 hover:shadow-lift motion-reduce:hover:translate-y-0",
        "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background",
      )}
    >
      <div className="relative">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
          priority={priority}
          zoom={!soldOut}
          className={cn(soldOut && "opacity-60 grayscale")}
        />
        <span
          aria-hidden="true"
          className="glass absolute top-3 right-3 flex size-8 translate-y-1 items-center justify-center rounded-full border text-foreground opacity-0 shadow-soft transition-[opacity,translate] duration-300 group-hover:translate-y-0 group-hover:opacity-100"
        >
          <ArrowUpRight className="size-4" />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 px-2 pt-4 pb-2">
        <div className="flex items-start justify-between gap-3">
          <h3
            className={cn(
              "text-[0.95rem] leading-snug font-medium tracking-tight",
              soldOut && "text-muted-foreground",
            )}
          >
            <Link href={`/products/${product.id}`} className="outline-none">
              {/* Stretched link: the whole card is clickable, one tab stop. */}
              <span aria-hidden="true" className="absolute inset-0 rounded-2xl" />
              {product.name}
            </Link>
          </h3>
          <p className="shrink-0 text-[0.95rem] font-semibold tabular-nums">
            {formatMoney(product.priceMinor, product.currency)}
          </p>
        </div>
        <AvailabilityBadge available={product.available} className="mt-auto" />
      </div>
    </article>
  );
}
