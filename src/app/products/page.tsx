import { PackageOpen } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/storefront/empty-state";
import { parseListingQuery, type RawSearchParams } from "@/components/storefront/listing";
import { ProductListing } from "@/components/storefront/product-listing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

// Stock changes with every order; never serve a cached listing.
export const dynamic = "force-dynamic";

export async function generateMetadata({ searchParams }: { searchParams: Promise<RawSearchParams> }): Promise<Metadata> {
  const { category } = parseListingQuery(await searchParams);
  if (category.length === 1) {
    const match = (await new CatalogRepository(await createSupabaseServerClient()).listShopCategories()).find(
      (candidate) => candidate.slug === category[0],
    );
    if (match) return { title: match.name, description: match.description || `Shop ${match.name} at FastCart.` };
  }
  return { title: "Shop all", description: "Every product at FastCart, with live stock." };
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const catalog = new CatalogRepository(await createSupabaseServerClient());
  const [params, products, categories] = await Promise.all([searchParams, catalog.listActive(), catalog.listShopCategories()]);

  const query = parseListingQuery(params);
  const selected = categories.filter((category) => query.category.includes(category.slug));
  const activeCategory = selected.length === 1 ? selected[0] : undefined;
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
