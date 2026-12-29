"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { cn } from "@/lib/utils";

interface SortSelectProps {
  value: string;
  /** Each option carries its fully-built href, computed on the server. */
  options: readonly { value: string; label: string; href: string }[];
  className?: string;
}

/** Sort dropdown. Navigates on change; without JavaScript the select's hrefs are mirrored as links in a noscript block. */
export function SortSelect({ value, options, className }: SortSelectProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div className={cn("relative inline-flex items-center gap-2", className)}>
      <label htmlFor="listing-sort" className="text-sm text-muted-foreground">
        Sort by
      </label>
      <div className="relative">
        <select
          id="listing-sort"
          value={value}
          aria-busy={pending}
          onChange={(event) => {
            const option = options.find((candidate) => candidate.value === event.target.value);
            if (option) startTransition(() => router.push(option.href, { scroll: false }));
          }}
          className="h-9 appearance-none rounded-full border border-input bg-background pr-9 pl-4 text-sm font-medium outline-none hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-busy:opacity-70"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
      </div>
      <noscript>
        <span className="flex gap-2 text-xs">
          {options.map((option) => (
            <a key={option.value} href={option.href} className="underline">
              {option.label}
            </a>
          ))}
        </span>
      </noscript>
    </div>
  );
}
