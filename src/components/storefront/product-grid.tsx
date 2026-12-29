import type { StorefrontProduct } from "@/domain/types";
import { ProductCard } from "@/components/storefront/product-card";
import { cn } from "@/lib/utils";

interface ProductGridProps {
  products: readonly StorefrontProduct[];
  /** How many leading cards get priority image loading (above the fold). Default 4. */
  priorityCount?: number;
  className?: string;
}

/**
 * Responsive product grid: 2 columns on phones, 3 on tablets, 4 on desktop.
 * Renders nothing for an empty list; callers own their empty state.
 */
export function ProductGrid({ products, priorityCount = 4, className }: ProductGridProps) {
  if (products.length === 0) return null;
  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4",
        className,
      )}
    >
      {products.map((product, index) => (
        <li
          key={product.id}
          className="flex animate-fade-up"
          style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
        >
          <ProductCard product={product} priority={index < priorityCount} />
        </li>
      ))}
    </ul>
  );
}
