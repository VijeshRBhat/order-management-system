import { Container } from "@/components/layout/container";
import { ProductCardSkeleton } from "@/components/products/product-card-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <Container className="flex flex-col gap-8 py-12 sm:py-16">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-9 w-64 max-w-full" />
      </div>
      <ul aria-hidden="true" className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <li key={index} className="flex">
            <ProductCardSkeleton />
          </li>
        ))}
      </ul>
    </Container>
  );
}
