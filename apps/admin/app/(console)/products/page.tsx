import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminProductRepository } from "@/repositories/admin-product-repository";
import { CatalogRepository } from "@/repositories/catalog-repository";
import { PageHeader } from "@/components/admin/page-header";
import { ProductsTable } from "@/components/admin/products-table";
import { LOW_STOCK_THRESHOLD } from "@/components/admin/stock-level";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  const { supabase } = await requireAdminPage("/products");
  const [products, categories] = await Promise.all([
    new AdminProductRepository(supabase).list(),
    new CatalogRepository(supabase).listCategories(),
  ]);
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const active = products.filter((product) => product.active).length;
  const low = products.filter((product) => product.onHand <= LOW_STOCK_THRESHOLD).length;

  return (
    <>
      <PageHeader
        title="Products"
        description={
          products.length > 0 ? (
            <>
              {products.length} {products.length === 1 ? "product" : "products"} · {active} active ·{" "}
              {low} low on stock
            </>
          ) : (
            "Your catalogue, pricing and inventory."
          )
        }
        actions={
          <Button asChild size="lg">
            <Link href="/products/new">
              <Plus data-icon="inline-start" aria-hidden="true" />
              New product
            </Link>
          </Button>
        }
      />
      <div
        className="animate-fade-up overflow-hidden rounded-2xl border bg-card shadow-soft"
        style={{ animationDelay: "80ms" }}
      >
        <ProductsTable products={products} categoryNames={categoryNames} />
      </div>
    </>
  );
}
