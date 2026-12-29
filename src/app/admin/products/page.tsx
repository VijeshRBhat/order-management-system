import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminProductRepository } from "@/repositories/admin-product-repository";
import { buttonClass } from "@/components/forms/form-controls";
import { ProductsTable } from "@/components/admin/products-table";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProductsPage() {
  const { supabase } = await requireAdminPage("/admin/products");
  const products = await new AdminProductRepository(supabase).list();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Products</h1>
        <Link href="/admin/products/new" className={buttonClass("primary")}>
          New product
        </Link>
      </div>
      <ProductsTable products={products} />
    </div>
  );
}
