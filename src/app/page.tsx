import { ProductCard } from "@/components/products/product-card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

// Availability changes with every order; never serve a cached listing.
export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, products] = await Promise.all([
    searchParams,
    createSupabaseServerClient().then((client) => new CatalogRepository(client).listActive()),
  ]);

  return (
    <section aria-labelledby="products-heading" className="flex flex-col gap-6">
      {error === "forbidden" ? (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          You don&apos;t have access to the admin area.
        </p>
      ) : null}
      <h1 id="products-heading" className="text-2xl font-semibold text-zinc-900">
        Products
      </h1>
      {products.length === 0 ? (
        <p className="text-zinc-600">
          No products are available right now. Please check back soon.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product, index) => (
            <li key={product.id} className="flex">
              <ProductCard product={product} priority={index < 4} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
