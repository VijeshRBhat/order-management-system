import { Skeleton } from "@/components/ui/skeleton";

/** Form placeholder rendered inside the auth split layout. */
export default function AuthLoading() {
  return (
    <div className="w-full max-w-sm">
      <span className="sr-only" role="status">
        Loading…
      </span>
      <div aria-hidden="true" className="flex flex-col gap-5">
        <Skeleton className="h-9 w-40" />
        <Skeleton className="h-4 w-64 max-w-full" />
        <Skeleton className="mt-4 h-10 w-full rounded-md" />
        <Skeleton className="h-10 w-full rounded-md" />
        <Skeleton className="h-10 w-full rounded-md" />
      </div>
    </div>
  );
}
