import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { categoryHref } from "@/components/layout/nav-types";
import { SearchForm } from "@/components/layout/search-form";
import { EmptyState } from "@/components/storefront/empty-state";
import { firstParam, normaliseSearchTerm, parseListingQuery, searchProducts, type RawSearchParams } from "@/components/storefront/listing";
import { ProductListing } from "@/components/storefront/product-listing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

// Results include live stock.
export const dynamic = "force-dynamic";

interface SearchPageProps {
  searchParams: Promise<RawSearchParams>;
}

export async function generateMetadata({ searchParams }: SearchPageProps): Promise<Metadata> {
  const term = normaliseSearchTerm(firstParam((await searchParams).q));
  // Search result pages are not useful in search engines.
  return { title: term ? `Search: ${term}` : "Search", robots: { index: false } };
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const catalog = new CatalogRepository(await createSupabaseServerClient());
  const [params, products, categories] = await Promise.all([searchParams, catalog.listActive(), catalog.listShopCategories()]);
  const term = normaliseSearchTerm(firstParam(params.q));
  const results = term ? searchProducts(products, term) : [];

  const suggestions = (
    <ul className="flex flex-wrap justify-center gap-2">
      <li>
        <Link href="/products" className="inline-flex h-9 items-center rounded-full border px-4 text-sm hover:bg-muted">
          Shop all
        </Link>
      </li>
      {categories.map((category) => (
        <li key={category.slug}>
          <Link
            href={categoryHref(category.slug)}
            className="inline-flex h-9 items-center rounded-full border px-4 text-sm hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {category.name}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <ProductListing
      basePath="/search"
      title={term ? <>Results for &ldquo;{term}&rdquo;</> : "Search"}
      description={
        term
          ? `${results.length} ${results.length === 1 ? "product matches" : "products match"} your search.`
          : "Search by product name, description or SKU."
      }
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "Search" }]}
      intro={<SearchForm id="search-page" defaultValue={term} className="mt-6 max-w-xl" />}
      products={results}
      query={parseListingQuery(params)}
      categories={categories}
      extraParams={{ q: term }}
      emptyState={
        <EmptyState
          icon={SearchX}
          title={term ? `No products match “${term}”` : "What are you looking for?"}
          description={term ? "Check the spelling, try a more general word, or browse a category." : "Type a search above, or browse a category."}
        >
          {suggestions}
        </EmptyState>
      }
    />
  );
}
