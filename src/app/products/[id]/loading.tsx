import { Container } from "@/components/layout/container";
import { Skeleton } from "@/components/ui/skeleton";

export default function ProductLoading() {
  return (
    <Container className="py-8 sm:py-12">
      <span className="sr-only" role="status">
        Loading product…
      </span>
      <div aria-hidden="true" className="flex flex-col gap-8">
        <Skeleton className="h-4 w-56" />
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="rounded-3xl border bg-card p-2 shadow-soft">
            <Skeleton className="aspect-square w-full rounded-[1.4rem]" />
          </div>
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-4">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-4/5" />
              <Skeleton className="h-7 w-28" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-11/12" />
              <Skeleton className="h-4 w-3/4" />
            </div>
            <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-soft">
              <Skeleton className="h-10 w-36" />
              <Skeleton className="h-11 w-full" />
            </div>
            <div className="flex flex-col divide-y border-t">
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} className="flex items-start gap-4 py-4">
                  <Skeleton className="size-9 rounded-xl" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}
