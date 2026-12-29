import { Container } from "@/components/layout/container";
import { ProductCardSkeleton } from "@/components/storefront/product-card";

export default function Loading() {
  return (
    <>
      <span className="sr-only" role="status">
        Loading…
      </span>
      <div aria-hidden="true">
        <div className="min-h-[28rem] animate-pulse bg-surface sm:min-h-[34rem] lg:min-h-[40rem]" />
        <Container className="flex flex-col gap-8 py-16 sm:py-24">
          <div className="h-8 w-56 animate-pulse rounded bg-muted" />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <li key={index} className="flex">
                <ProductCardSkeleton />
              </li>
            ))}
          </ul>
        </Container>
      </div>
    </>
  );
}
