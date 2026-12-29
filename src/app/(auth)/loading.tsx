import { Skeleton } from "@/components/ui/skeleton";

/** Form-card placeholder rendered inside the auth split layout. */
export default function AuthLoading() {
  return (
    <div className="w-full max-w-md">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <div aria-hidden="true" className="flex flex-col gap-5 rounded-3xl border bg-card p-8 shadow-soft">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64 max-w-full" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>
    </div>
  );
}
