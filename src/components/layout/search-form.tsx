import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

interface SearchFormProps {
  /** Distinguishes multiple instances on one page (header vs mobile sheet vs search page). */
  id: string;
  defaultValue?: string;
  className?: string;
  autoFocus?: boolean;
  /** Client-only hook, e.g. to close a sheet; the GET navigation still happens. */
  onSubmit?: () => void;
}

/** Plain GET form to /search?q=… — works without JavaScript. */
export function SearchForm({ id, defaultValue, className, autoFocus, onSubmit }: SearchFormProps) {
  const inputId = `${id}-q`;
  return (
    <form role="search" action="/search" method="get" onSubmit={onSubmit} className={cn("relative w-full", className)}>
      <label htmlFor={inputId} className="sr-only">
        Search products
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        id={inputId}
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Search products"
        autoComplete="off"
        enterKeyHint="search"
        maxLength={100}
        autoFocus={autoFocus}
        className="h-10 w-full rounded-full border border-input bg-background pr-4 pl-10 text-sm shadow-none transition-colors outline-none placeholder:text-muted-foreground hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}
