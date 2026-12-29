import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { isId } from "@/domain/ids";
import { AddToCartForm } from "@/components/cart/add-to-cart-form";
import { AvailabilityBadge } from "@/components/products/availability-badge";
import { ProductImage } from "@/components/products/product-image";
import { formatMoney } from "@/domain/money";
import type { StorefrontProduct } from "@/domain/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

/** Active product by id, or null for malformed/unknown/inactive ids. Memoised per request. */
const loadProduct = cache(async (id: string): Promise<StorefrontProduct | null> => {
  if (!isId(id)) return null;
  return new CatalogRepository(await createSupabaseServerClient()).getById(id);
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const product = await loadProduct((await params).id);
  return { title: product ? product.name : "Product not found" };
}

export default async function ProductPage({ params }: PageProps) {
  const product = await loadProduct((await params).id);
  if (!product) notFound();

  return (
    <article className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb">
        <Link
          href="/"
          className="text-sm text-zinc-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
        >
          ← All products
        </Link>
      </nav>
      <div className="grid gap-8 md:grid-cols-2">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          sizes="(min-width: 768px) 50vw, 100vw"
          priority
        />
        <div className="flex flex-col gap-4">
          <h1 className="text-2xl font-semibold text-zinc-900">{product.name}</h1>
          <div className="flex items-center gap-3">
            <p className="text-xl font-medium text-zinc-900">
              {formatMoney(product.priceMinor, product.currency)}
            </p>
            <AvailabilityBadge available={product.available} />
          </div>
          {product.description ? (
            <p className="whitespace-pre-line text-zinc-700">{product.description}</p>
          ) : null}
          <p className="text-xs text-zinc-500">SKU {product.sku}</p>
          <AddToCartForm productId={product.id} available={product.available} />
        </div>
      </div>
    </article>
  );
}
