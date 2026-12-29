import { PackageOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { EmptyState } from "@/components/storefront/empty-state";
import { parseListingQuery, type RawSearchParams } from "@/components/storefront/listing";
import { ProductListing } from "@/components/storefront/product-listing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

// Stock changes with every order; never serve a cached listing.
export const dynamic = "force-dynamic";

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
}

/** Shared by generateMetadata and the page within one request. */
const loadCategory = cache(async (slug: string) => {
  const categories = await new CatalogRepository(await createSupabaseServerClient()).listShopCategories();
  return categories.find((category) => category.slug === slug) ?? null;
});

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const category = await loadCategory((await params).slug);
  if (!category) return { title: "Category not found" };
  return { title: category.name, description: category.description || `Shop ${category.name} at FastCart.` };
}

/*
 * Deliberately no loading.tsx in this segment: notFound() must run before any
 * streaming boundary so unknown slugs return a real HTTP 404, not a 200.
 */
export default async function CategoryPage({ params, searchParams }: CategoryPageProps) {
  const { slug } = await params;
  const category = await loadCategory(slug);
  if (!category) notFound();

  const catalog = new CatalogRepository(await createSupabaseServerClient());
  const [query, products] = await Promise.all([searchParams.then(parseListingQuery), catalog.listByCategory(category.slug)]);

  return (
    <ProductListing
      basePath={`/category/${encodeURIComponent(category.slug)}`}
      title={category.name}
      description={category.description || undefined}
      breadcrumbs={[{ label: "Home", href: "/" }, { label: "Shop all", href: "/products" }, { label: category.name }]}
      products={products}
      // The category is fixed by the path; ignore a stray ?category= param.
      query={{ ...query, category: [] }}
      emptyState={
        <EmptyState icon={PackageOpen} title={`No ${category.name.toLowerCase()} in stock right now`} description="New products are added regularly.">
          <Link href="/products" className="text-sm font-medium underline underline-offset-4">
            Browse all products
          </Link>
        </EmptyState>
      }
    />
  );
}
