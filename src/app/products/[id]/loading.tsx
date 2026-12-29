import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProductLoading() {
  return (
    <Container className="pt-6 pb-20 sm:pt-8">
      <span className="sr-only" role="status">
        Loading product…
      </span>
      <div aria-hidden="true" className="flex flex-col gap-8">
        <Skeleton className="h-4 w-56" />
        <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
          <Skeleton className="aspect-square w-full rounded-lg" />
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-4/5" />
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-4 w-20" />
            </div>
            <Skeleton className="h-10 w-36 rounded-md" />
            <div className="flex flex-col gap-3">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
            </div>
            <Skeleton className="h-24 w-full rounded-md" />
            <div className="flex flex-col divide-y border-y">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="py-4">
                  <Skeleton className="h-4 w-40" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}
