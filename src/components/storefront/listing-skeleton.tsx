import { ProductCardSkeleton } from "@/components/storefront/product-card";

/** Placeholder for listing pages; mirrors ProductListing's layout. */
export function ListingSkeleton({ label = "Loading…", count = 6 }: { label?: string; count?: number }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-8 sm:px-6 lg:px-8">
      <span className="sr-only" role="status">
        {label}
      </span>
      <div aria-hidden="true">
        <div className="h-4 w-32 animate-pulse rounded bg-muted" />
        <div className="mt-6 h-9 w-64 max-w-full animate-pulse rounded bg-muted" />
        <div className="mt-8 grid gap-10 border-t pt-8 lg:grid-cols-[13rem_1fr] xl:gap-14">
          <div className="hidden flex-col gap-3 lg:flex">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="h-4 w-full animate-pulse rounded bg-muted" />
            ))}
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3">
            {Array.from({ length: count }, (_, index) => (
              <li key={index} className="flex">
                <ProductCardSkeleton />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
