import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Pagination as PaginationNav, PaginationContent, PaginationEllipsis, PaginationItem } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";

/** Page numbers to show: first, last, and a window around the current page; null marks a gap. */
function pageWindow(page: number, pageCount: number): (number | null)[] {
  const pages = new Set([1, pageCount, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1] > 1 ? [null, p] : [p]));
}

/** Numbered pagination that preserves the current filters (plain links, works without JS). */
export function Pagination({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;

  return (
    <PaginationNav aria-label="Pagination" className="justify-between gap-3">
      <p className="text-sm text-muted-foreground">
        Page <span className="font-medium text-foreground tabular-nums">{page}</span> of{" "}
        <span className="tabular-nums">{pageCount}</span>
      </p>
      <PaginationContent>
        <PaginationItem>
          {page > 1 ? (
            <Link
              href={hrefFor(Math.min(page - 1, pageCount))}
              rel="prev"
              className={cn(buttonVariants({ variant: "ghost" }), "pl-1.5")}
            >
              <ChevronLeft aria-hidden="true" />
              <span>Previous</span>
            </Link>
          ) : null}
        </PaginationItem>
        {pageWindow(Math.min(page, pageCount), pageCount).map((p, i) => (
          <PaginationItem key={p ?? `gap-${i}`} className="hidden sm:block">
            {p === null ? (
              <PaginationEllipsis />
            ) : (
              <Link
                href={hrefFor(p)}
                aria-label={`Page ${p}`}
                aria-current={p === page ? "page" : undefined}
                className={cn(
                  buttonVariants({ variant: p === page ? "outline" : "ghost", size: "icon" }),
                  "tabular-nums",
                  p === page && "bg-card shadow-soft",
                )}
              >
                {p}
              </Link>
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          {page < pageCount ? (
            <Link
              href={hrefFor(page + 1)}
              rel="next"
              className={cn(buttonVariants({ variant: "ghost" }), "pr-1.5")}
            >
              <span>Next</span>
              <ChevronRight aria-hidden="true" />
            </Link>
          ) : null}
        </PaginationItem>
      </PaginationContent>
    </PaginationNav>
  );
}
