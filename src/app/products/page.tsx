import { PackageOpen } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/storefront/empty-state";
import { parseListingQuery, type RawSearchParams } from "@/components/storefront/listing";
import { ProductListing } from "@/components/storefront/product-listing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

// Stock changes with every order; never serve a cached listing.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shop all",
  description: "Every product at FastCart, with live stock.",
};

export default async function ProductsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const catalog = new CatalogRepository(await createSupabaseServerClient());
  const [params, products, categories] = await Promise.all([searchParams, catalog.listActive(), catalog.listCategories()]);

  const query = parseListingQuery(params);
  const activeCategory = categories.find((category) => category.slug === query.category);
  const heading = activeCategory?.name ?? "Shop all";

  return (
    <ProductListing
      basePath="/products"
      title={heading}
      description="The full catalogue. Stock levels are live, so what you see is what can be ordered."
      breadcrumbs={[{ label: "Home", href: "/" }, activeCategory ? { label: "Shop all", href: "/products" } : { label: "Shop all" }, ...(activeCategory ? [{ label: activeCategory.name }] : [])]}
      products={products}
      query={query}
      categories={categories}
      emptyState={
        <EmptyState
          icon={PackageOpen}
          title="Nothing on the shelves yet"
          description="No products are available right now. Please check back soon."
        />
      }
    />
  );
}
