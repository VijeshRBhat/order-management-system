import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth/session";
import { PageHeader } from "@/components/admin/page-header";
import { ProductForm } from "@/components/admin/product-form";
import { createProductAction } from "../actions";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireAdminPage("/admin/products/new");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8">
      <PageHeader
        back={{ href: "/admin/products", label: "All products" }}
        title="New product"
        description="Add a product to the catalogue with its price and opening stock."
      />
      <div className="animate-fade-up" style={{ animationDelay: "80ms" }}>
        <ProductForm action={createProductAction} />
      </div>
    </div>
  );
}
