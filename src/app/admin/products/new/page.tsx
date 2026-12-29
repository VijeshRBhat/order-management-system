import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminPage } from "@/lib/auth/session";
import { ProductForm } from "@/components/admin/product-form";
import { createProductAction } from "../actions";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireAdminPage("/admin/products/new");

  return (
    <div className="max-w-2xl space-y-6">
      <Link
        href="/admin/products"
        className="text-sm text-zinc-700 underline underline-offset-2 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
      >
        ← All products
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight">New product</h1>
      <section className="rounded-lg border border-zinc-200 bg-white p-6">
        <ProductForm action={createProductAction} />
      </section>
    </div>
  );
}
