import { Check, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatMoney } from "@/domain/money";
import type { StorefrontProduct } from "@/domain/types";
import type { NavCategory } from "@/components/layout/nav-types";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/storefront/breadcrumbs";
import {
  PRICE_BUCKETS,
  PAGE_SIZE,
  SORT_OPTIONS,
  applyListing,
  isFiltered,
  listingHref,
  toggled,
  type ListingQuery,
  type PriceBucket,
} from "@/components/storefront/listing";
import { ProductGrid } from "@/components/storefront/product-grid";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { SortSelect } from "@/components/storefront/sort-select";
import { cn } from "@/lib/utils";

interface ProductListingProps {
  /** Path the filter/sort links point at, e.g. "/products" or "/category/bags". */
  basePath: string;
  title: ReactNode;
  description?: ReactNode;
  breadcrumbs: readonly BreadcrumbItem[];
  /** The full set for this page (all active, one category, or search hits) before filters. */
  products: readonly StorefrontProduct[];
  query: ListingQuery;
  /** Offer a category facet (omit on category pages). */
  categories?: readonly NavCategory[];
  /** Params to preserve across filter links, e.g. { q } on search. */
  extraParams?: Record<string, string | undefined>;
  /** Shown when `products` itself is empty (nothing to filter). */
  emptyState: ReactNode;
  /** Optional content above the toolbar (e.g. the search box). */
  intro?: ReactNode;
}

function priceLabel(bucket: PriceBucket, currency: string): string {
  const money = (minor: number) => formatMoney(minor, currency).replace(/\.00$/, "");
  const { min, max } = PRICE_BUCKETS.find((candidate) => candidate.value === bucket)!;
  if (min === 0) return `Under ${money(max)}`;
  if (!Number.isFinite(max)) return `${money(min)} and over`;
  return `${money(min)} – ${money(max)}`;
}

function FilterOption({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  const disabled = count === 0 && !active;
  return (
    <li>
      <Link
        href={href}
        scroll={false}
        role="checkbox"
        aria-checked={active}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : undefined}
        className={cn(
          "flex items-center gap-2.5 rounded-md py-1.5 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
          active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
          disabled && "pointer-events-none opacity-45",
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
            active ? "border-foreground bg-foreground text-background" : "border-input",
          )}
        >
          {active ? <Check className="size-3" strokeWidth={3} /> : null}
        </span>
        <span className="flex-1">{label}</span>
        <span className="text-xs tabular-nums">{count}</span>
      </Link>
    </li>
  );
}

function FilterGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2 border-t pt-5 first:border-t-0 first:pt-0">
      <legend className="eyebrow mb-2 text-foreground">{title}</legend>
      <ul className="flex flex-col">{children}</ul>
    </fieldset>
  );
}

/**
 * Server-rendered listing page body: breadcrumb, title + count, filters,
 * sort, grid and empty states. Every control is a link or GET navigation.
 */
export function ProductListing({
  basePath,
  title,
  description,
  breadcrumbs,
  products,
  query,
  categories,
  extraParams = {},
  emptyState,
  intro,
}: ProductListingProps) {
  const matching = applyListing(products, query);
  const pageCount = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  const visible = matching.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const currency = products[0]?.currency ?? "GBP";
  const href = (overrides: Partial<ListingQuery>) => listingHref(basePath, query, overrides, extraParams);
  const countWith = (overrides: Partial<ListingQuery>) => applyListing(products, { ...query, ...overrides }).length;
  const facetCategories = (categories ?? []).filter((category) =>
    products.some((product) => product.category?.slug === category.slug),
  );

  const activeChips: { label: string; href: string }[] = [
    ...query.category.map((slug) => ({
      label: facetCategories.find((c) => c.slug === slug)?.name ?? slug,
      href: href({ category: toggled(query.category, slug) }),
    })),
    ...query.price.map((bucket) => ({ label: priceLabel(bucket, currency), href: href({ price: toggled(query.price, bucket) }) })),
    ...(query.inStock ? [{ label: "In stock", href: href({ inStock: false }) }] : []),
  ];

  const filters = (
    <div className="flex flex-col gap-5">
      {facetCategories.length > 0 ? (
        <FilterGroup title="Category">
          {facetCategories.map((category) => {
            const active = query.category.includes(category.slug);
            return (
              <FilterOption
                key={category.slug}
                href={href({ category: toggled(query.category, category.slug) })}
                active={active}
                label={category.name}
                count={countWith({ category: [category.slug] })}
              />
            );
          })}
        </FilterGroup>
      ) : null}
      <FilterGroup title="Price">
        {PRICE_BUCKETS.map((bucket) => {
          const active = query.price.includes(bucket.value);
          return (
            <FilterOption
              key={bucket.value}
              href={href({ price: toggled(query.price, bucket.value) })}
              active={active}
              label={priceLabel(bucket.value, currency)}
              count={countWith({ price: [bucket.value] })}
            />
          );
        })}
      </FilterGroup>
      <FilterGroup title="Availability">
        <FilterOption
          href={href({ inStock: !query.inStock })}
          active={query.inStock}
          label="In stock only"
          count={countWith({ inStock: true })}
        />
      </FilterGroup>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pt-6 pb-8 sm:px-6 lg:px-8">
      <Breadcrumbs items={breadcrumbs} />
      <header className="mt-6 flex flex-col gap-2 border-b pb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">{title}</h1>
        {description ? <p className="max-w-2xl text-pretty text-muted-foreground">{description}</p> : null}
      </header>
      {intro}

      {products.length === 0 ? (
        <div className="mt-10">{emptyState}</div>
      ) : (
        <div className="mt-8 grid gap-10 lg:grid-cols-[13rem_1fr] xl:gap-14">
          <aside aria-label="Filters" className="hidden lg:block">
            <div className="sticky top-32">{filters}</div>
          </aside>

          <div className="flex min-w-0 flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
                {matching.length} {matching.length === 1 ? "product" : "products"}
              </p>
              <SortSelect
                value={query.sort}
                options={SORT_OPTIONS.map((option) => ({ ...option, href: href({ sort: option.value }) }))}
              />
            </div>

            <details className="group rounded-lg border lg:hidden">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                <SlidersHorizontal aria-hidden="true" className="size-4" />
                Filters
                {activeChips.length > 0 ? (
                  <span className="rounded-full bg-foreground px-1.5 text-xs text-background tabular-nums">{activeChips.length}</span>
                ) : null}
                <span aria-hidden="true" className="ml-auto text-muted-foreground group-open:rotate-45 transition-transform">
                  +
                </span>
              </summary>
              <div className="border-t px-4 py-5">{filters}</div>
            </details>

            {activeChips.length > 0 ? (
              <ul aria-label="Active filters" className="flex flex-wrap items-center gap-2">
                {activeChips.map((chip) => (
                  <li key={chip.label}>
                    <Link
                      href={chip.href}
                      scroll={false}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      {chip.label}
                      <X aria-hidden="true" className="size-3.5" />
                      <span className="sr-only">(remove filter)</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href={href({ category: [], price: [], inStock: false })}
                    scroll={false}
                    className="rounded-sm px-1 text-sm underline underline-offset-4 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    Clear all
                  </Link>
                </li>
              </ul>
            ) : null}

            {visible.length > 0 ? (
              <>
                <ProductGrid products={visible} className="lg:grid-cols-3" />
                <ListingPagination page={page} pageCount={pageCount} hrefFor={(n) => href({ page: n })} />
              </>
            ) : (
              <div className="rounded-lg border border-dashed px-6 py-16 text-center">
                <p className="font-medium">No products match these filters</p>
                <p className="mt-1 text-sm text-muted-foreground">Try removing a filter to see more.</p>
                {isFiltered(query) ? (
                  <Link
                    href={href({ category: [], price: [], inStock: false })}
                    scroll={false}
                    className="mt-4 inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/85"
                  >
                    Clear filters
                  </Link>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** First, last and the current page's neighbours; null marks a gap ("…"). */
function pageWindow(page: number, pageCount: number): (number | null)[] {
  const wanted = new Set([1, pageCount, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pageCount));
  // Avoid a lone gap of one page: show the page instead of "…".
  if (wanted.has(3) && !wanted.has(2)) wanted.add(2);
  if (wanted.has(pageCount - 2) && !wanted.has(pageCount - 1)) wanted.add(pageCount - 1);
  const sorted = [...wanted].sort((a, b) => a - b);
  return sorted.flatMap((n, index) => (index > 0 && n - sorted[index - 1] > 1 ? [null, n] : [n]));
}

function ListingPagination({
  page,
  pageCount,
  hrefFor,
}: {
  page: number;
  pageCount: number;
  hrefFor: (page: number) => string;
}) {
  if (pageCount <= 1) return null;
  const pages = pageWindow(page, pageCount);
  return (
    <Pagination className="mt-10">
      <PaginationContent>
        {page > 1 ? (
          <PaginationItem>
            <PaginationPrevious href={hrefFor(page - 1)} />
          </PaginationItem>
        ) : null}
        {pages.map((n, index) =>
          n === null ? (
            <PaginationItem key={`gap-${index}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={n}>
              <PaginationLink href={hrefFor(n)} isActive={n === page}>
                {n}
              </PaginationLink>
            </PaginationItem>
          ),
        )}
        {page < pageCount ? (
          <PaginationItem>
            <PaginationNext href={hrefFor(page + 1)} />
          </PaginationItem>
        ) : null}
      </PaginationContent>
    </Pagination>
  );
}
