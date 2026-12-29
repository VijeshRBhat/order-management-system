import { Skeleton } from "@/components/ui/skeleton";

/** Placeholder with the same footprint as ProductCard. */
export function ProductCardSkeleton() {
  return (
    <div className="flex w-full flex-col rounded-2xl border bg-card p-2 shadow-soft">
      <Skeleton className="aspect-square w-full rounded-xl" />
      <div className="flex flex-col gap-3 px-2 pt-4 pb-2">
        <div className="flex items-start justify-between gap-3">
          <Skeleton className="h-4 w-3/5" />
          <Skeleton className="h-4 w-12" />
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
    </div>
  );
}
