import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Lock, History, PackageCheck } from "lucide-react";
import { isId } from "@/domain/ids";
import { AddToCartForm } from "@/components/cart/add-to-cart-form";
import { Container } from "@/components/layout/container";
import { AvailabilityBadge, LowStockMeter } from "@/components/products/availability-badge";
import { ProductImage } from "@/components/products/product-image";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { formatMoney } from "@/domain/money";
import type { StorefrontProduct } from "@/domain/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

const PROMISES = [
  { icon: PackageCheck, title: "Reserved at checkout", body: "Stock is held for you while you pay — no overselling." },
  { icon: History, title: "Order history", body: "Every status change is visible in My orders." },
  { icon: Lock, title: "Secure payment", body: "Checkout is processed securely by Stripe." },
] as const;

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
    <Container className="py-8 sm:py-12">
      <article className="flex flex-col gap-8">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/" className="rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  Home
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link
                  href="/#products"
                  className="rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  All products
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate">{product.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="group animate-fade-up rounded-3xl border bg-card p-2 shadow-soft">
              <ProductImage
                src={product.imageUrl}
                alt={product.name}
                sizes="(min-width: 1024px) 50vw, 100vw"
                priority
                zoom
                className="rounded-[1.4rem]"
              />
            </div>
          </div>

          <div className="flex animate-fade-up flex-col gap-8 [animation-delay:80ms]">
            <div className="flex flex-col gap-4">
              <p className="font-mono text-xs tracking-wide text-muted-foreground uppercase">
                SKU {product.sku}
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                {product.name}
              </h1>
              <p className="text-2xl font-medium tabular-nums">
                {formatMoney(product.priceMinor, product.currency)}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <AvailabilityBadge available={product.available} />
                <LowStockMeter available={product.available} />
              </div>
            </div>

            {product.description ? (
              <p className="leading-relaxed whitespace-pre-line text-pretty text-muted-foreground">
                {product.description}
              </p>
            ) : null}

            <div className="rounded-2xl border bg-card p-5 shadow-soft">
              <AddToCartForm productId={product.id} available={product.available} productName={product.name} />
            </div>

            <ul aria-label="Delivery and returns" className="flex flex-col divide-y border-t">
              {PROMISES.map(({ icon: Icon, title, body }) => (
                <li key={title} className="flex items-start gap-4 py-4">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{title}</p>
                    <p className="text-sm text-muted-foreground">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </article>
    </Container>
  );
}
