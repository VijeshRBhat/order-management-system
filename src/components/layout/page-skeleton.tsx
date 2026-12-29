import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Generic route-loading placeholder (heading plus content blocks). Routes that
 * are not product listings use it so they don't inherit the root product-grid
 * skeleton from src/app/loading.tsx.
 */
export function PageSkeleton({ label = "Loading…", rows = 3 }: { label?: string; rows?: number }) {
  return (
    <Container className="py-10 sm:py-14">
      <span className="sr-only" role="status">
        {label}
      </span>
      <div aria-hidden="true" className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-9 w-64 max-w-full" />
        </div>
        <div className="flex flex-col gap-4">
          {Array.from({ length: rows }, (_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    </Container>
  );
}
