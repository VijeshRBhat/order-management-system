import type { Metadata } from "next";
import Link from "next/link";
import { notFound, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { CreditCard, PackageCheck, RotateCcw } from "lucide-react";
import { AddToCartForm } from "@/components/cart/add-to-cart-form";
import { getSessionUser } from "@/lib/auth/session";
import { startCheckoutAction } from "@/app/checkout/actions";
import { Container } from "@/components/layout/container";
import { StockStatus } from "@/components/products/availability-badge";
import { ProductDetails, type DetailSection } from "@/components/products/product-details";
import { ProductGallery } from "@/components/products/product-gallery";
import { Price } from "@/components/storefront/price";
import { ProductCardSkeleton } from "@/components/storefront/product-card";
import { ProductGrid } from "@/components/storefront/product-grid";
import { SectionHeading } from "@/components/storefront/section-heading";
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
import { loadProduct } from "./load-product";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

const RELATED_LIMIT = 4;

const LINK_CLASS =
  "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const product = await loadProduct((await params).id);
  if (!product) return { title: "Product not found" };
  const description = product.description
    ? product.description.replace(/\s+/g, " ").trim().slice(0, 155)
    : `${product.name}, ${formatMoney(product.priceMinor, product.currency)}.`;
  return {
    title: product.name,
    description,
    openGraph: {
      title: product.name,
      description,
      images: product.imageUrl ? [{ url: product.imageUrl, alt: product.name }] : undefined,
    },
  };
}

function detailSections(product: StorefrontProduct): DetailSection[] {
  return [
    {
      title: "Description",
      defaultOpen: true,
      body: product.description ? (
        <p className="whitespace-pre-line text-pretty">{product.description}</p>
      ) : (
        <p>No description has been added for this product yet.</p>
      ),
    },
    {
      title: "Product details",
      body: (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
          <dt>SKU</dt>
          <dd className="font-mono text-foreground">{product.sku}</dd>
          {product.category ? (
            <>
              <dt>Category</dt>
              <dd className="text-foreground">{product.category.name}</dd>
            </>
          ) : null}
          <dt>Availability</dt>
          <dd className="text-foreground">
            {product.available > 0 ? `${product.available} available` : "Sold out"}
          </dd>
        </dl>
      ),
    },
    {
      title: "Payment and checkout",
      body: (
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Secure payment by Stripe.</li>
          <li>Prices and stock are confirmed on the server when you check out.</li>
          <li>Free shipping on all orders.</li>
        </ul>
      ),
    },
    {
      title: "Reservations and cancellation",
      body: (
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Your items are reserved while you complete payment.</li>
          <li>
            Unpaid orders can be paid or cancelled from My orders; an expired checkout is cancelled
            automatically and the stock is released.
          </li>
        </ul>
      ),
    },
  ];
}

const HIGHLIGHTS = [
  { icon: CreditCard, text: "Secure payment by Stripe" },
  { icon: PackageCheck, text: "Stock reserved while you pay" },
  { icon: RotateCcw, text: "Cancel unpaid orders any time" },
] as const;

/** "You may also like": other products from the same category. */
async function RelatedProducts({ product }: { product: StorefrontProduct }) {
  if (!product.category) return null;
  let related: StorefrontProduct[];
  try {
    const repository = new CatalogRepository(await createSupabaseServerClient());
    related = (await repository.listByCategory(product.category.slug))
      .filter((candidate) => candidate.id !== product.id)
      .slice(0, RELATED_LIMIT);
  } catch (error) {
    unstable_rethrow(error);
    // Recommendations are optional; never fail the product page over them.
    return null;
  }
  if (related.length === 0) return null;

  return (
    <section aria-labelledby="related-heading" className="flex flex-col gap-8 border-t pt-12 sm:pt-16">
      <SectionHeading
        id="related-heading"
        title="You may also like"
        action={{ href: `/category/${product.category.slug}`, label: `Shop ${product.category.name}` }}
      />
      <ProductGrid products={related} priorityCount={0} />
    </section>
  );
}

function RelatedSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-8 border-t pt-12 sm:pt-16">
      <div className="h-8 w-56 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: RELATED_LIMIT }, (_, index) => (
          <ProductCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export default async function ProductPage({ params }: PageProps) {
  const [product, user] = await Promise.all([loadProduct((await params).id), getSessionUser()]);
  if (!product) notFound();

  const priceLabel = formatMoney(product.priceMinor, product.currency);

  return (
    <Container className="pt-6 pb-28 sm:pt-8 lg:pb-20">
      <article aria-labelledby="product-heading" className="flex flex-col gap-8">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href="/" className={LINK_CLASS}>
                  Home
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                {product.category ? (
                  <Link href={`/category/${product.category.slug}`} className={LINK_CLASS}>
                    {product.category.name}
                  </Link>
                ) : (
                  <Link href="/products" className={LINK_CLASS}>
                    All products
                  </Link>
                )}
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbPage className="truncate">{product.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductGallery src={product.imageUrl} alt={product.name} />
          </div>

          <div className="flex flex-col gap-6">
            <header className="flex flex-col gap-3">
              {product.category ? (
                <Link
                  href={`/category/${product.category.slug}`}
                  className={`w-fit text-xs font-medium tracking-wider text-muted-foreground uppercase hover:text-foreground ${LINK_CLASS}`}
                >
                  {product.category.name}
                </Link>
              ) : null}
              <h1
                id="product-heading"
                className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl"
              >
                {product.name}
              </h1>
              <Price
                amountMinor={product.priceMinor}
                currency={product.currency}
                className="text-xl sm:text-2xl"
              />
              <StockStatus available={product.available} />
            </header>

            <AddToCartForm
              productId={product.id}
              available={product.available}
              productName={product.name}
              priceLabel={priceLabel}
              showBuyNow
              stickyBar
              signedIn={user !== null}
              buyNow={startCheckoutAction}
            />

            <ul className="flex flex-col gap-2.5 rounded-md bg-muted/60 p-4 text-sm">
              {HIGHLIGHTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-2.5">
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                  {text}
                </li>
              ))}
            </ul>

            <p className="text-xs text-muted-foreground">
              SKU <span className="font-mono">{product.sku}</span>
            </p>

            <ProductDetails sections={detailSections(product)} />
          </div>
        </div>
      </article>

      <div className="mt-16 sm:mt-20">
        <Suspense fallback={<RelatedSkeleton />}>
          <RelatedProducts product={product} />
        </Suspense>
      </div>
    </Container>
  );
}
