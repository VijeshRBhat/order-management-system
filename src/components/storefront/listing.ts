import type { StorefrontProduct } from "@/domain/types";

/**
 * Pure helpers for product listings (/products, /category/[slug], /search).
 * All state lives in URL search params so listings are server-rendered,
 * shareable and work without JavaScript. Unknown values are ignored.
 */

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name: A to Z" },
] as const;
export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

/** Bounds in minor units; `max` is exclusive. */
export const PRICE_BUCKETS = [
  { value: "under-25", min: 0, max: 2500 },
  { value: "25-50", min: 2500, max: 5000 },
  { value: "50-100", min: 5000, max: 10000 },
  { value: "over-100", min: 10000, max: Number.POSITIVE_INFINITY },
] as const;
export type PriceBucket = (typeof PRICE_BUCKETS)[number]["value"];

export interface ListingQuery {
  sort: SortKey;
  category: string | null;
  price: PriceBucket | null;
  inStock: boolean;
  /** 1-based page number. */
  page: number;
}

/** Products per listing page; small pages keep image loading fast. */
export const PAGE_SIZE = 12;

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parseListingQuery(params: RawSearchParams): ListingQuery {
  const sort = firstParam(params.sort);
  const price = firstParam(params.price);
  const category = firstParam(params.category)?.trim();
  return {
    sort: SORT_OPTIONS.some((option) => option.value === sort) ? (sort as SortKey) : "featured",
    price: PRICE_BUCKETS.some((bucket) => bucket.value === price) ? (price as PriceBucket) : null,
    category: category && /^[a-z0-9-]{1,64}$/.test(category) ? category : null,
    inStock: firstParam(params.stock) === "in",
    page: Math.min(Math.max(Number.parseInt(firstParam(params.page) ?? "1", 10) || 1, 1), 1000),
  };
}

export function isFiltered(query: ListingQuery): boolean {
  return query.category !== null || query.price !== null || query.inStock;
}

/**
 * Filter and sort. Input order is the catalogue's own order (newest first),
 * which `newest` keeps and `featured` uses as a tiebreak after stock.
 */
export function applyListing(products: readonly StorefrontProduct[], query: ListingQuery): StorefrontProduct[] {
  const bucket = PRICE_BUCKETS.find((candidate) => candidate.value === query.price);
  const filtered = products.filter(
    (product) =>
      (!query.category || product.category?.slug === query.category) &&
      (!bucket || (product.priceMinor >= bucket.min && product.priceMinor < bucket.max)) &&
      (!query.inStock || product.available > 0),
  );

  const indexed = filtered.map((product, index) => ({ product, index }));
  const byIndex = (a: { index: number }, b: { index: number }) => a.index - b.index;
  switch (query.sort) {
    case "featured":
      indexed.sort((a, b) => Number(b.product.available > 0) - Number(a.product.available > 0) || byIndex(a, b));
      break;
    case "price-asc":
      indexed.sort((a, b) => a.product.priceMinor - b.product.priceMinor || byIndex(a, b));
      break;
    case "price-desc":
      indexed.sort((a, b) => b.product.priceMinor - a.product.priceMinor || byIndex(a, b));
      break;
    case "name":
      indexed.sort((a, b) => a.product.name.localeCompare(b.product.name, "en-GB") || byIndex(a, b));
      break;
    case "newest":
      break;
  }
  return indexed.map(({ product }) => product);
}

/**
 * Href for `basePath` with the query merged with `overrides` (null removes a
 * key). Defaults are omitted to keep URLs clean; `extra` carries unrelated
 * params such as the search term.
 */
export function listingHref(
  basePath: string,
  query: ListingQuery,
  overrides: Partial<ListingQuery> = {},
  extra: Record<string, string | undefined> = {},
): string {
  // Any filter/sort change returns to page 1 unless a page is given explicitly.
  const next = { ...query, page: 1, ...overrides };
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  if (next.category) params.set("category", next.category);
  if (next.price) params.set("price", next.price);
  if (next.inStock) params.set("stock", "in");
  if (next.sort !== "featured") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}

/** Case-insensitive AND match of every term against name, description and SKU. */
export function searchProducts(products: readonly StorefrontProduct[], rawQuery: string): StorefrontProduct[] {
  const terms = normaliseSearchTerm(rawQuery).toLocaleLowerCase("en-GB").split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [];
  const scored = products.flatMap((product, index) => {
    const name = product.name.toLocaleLowerCase("en-GB");
    const haystack = `${name}\n${product.description.toLocaleLowerCase("en-GB")}\n${product.sku.toLocaleLowerCase("en-GB")}`;
    if (!terms.every((term) => haystack.includes(term))) return [];
    const nameHits = terms.filter((term) => name.includes(term)).length;
    return [{ product, index, nameHits }];
  });
  // Name matches first; otherwise keep catalogue order. Listing sorts can re-order afterwards.
  scored.sort((a, b) => b.nameHits - a.nameHits || a.index - b.index);
  return scored.map(({ product }) => product);
}

export function normaliseSearchTerm(raw: string | undefined): string {
  return (raw ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
}
