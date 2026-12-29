import { ArrowRight, PackageCheck, ShieldAlert, ShieldCheck, Timer } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { categoryHref } from "@/components/layout/nav-types";
import { EmptyState } from "@/components/storefront/empty-state";
import { ProductCard } from "@/components/storefront/product-card";
import { ProductMedia } from "@/components/storefront/product-media";
import { SectionHeading } from "@/components/storefront/section-heading";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { StorefrontProduct } from "@/domain/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

// Availability changes with every order; never serve a cached listing.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "FastCart — everyday essentials, delivered fast" },
};

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Secure Stripe checkout",
    body: "Card details go straight to Stripe and never touch our servers. Test mode only.",
  },
  {
    icon: Timer,
    title: "Live stock",
    body: "Availability is read at request time and reserved when you check out.",
  },
  {
    icon: PackageCheck,
    title: "Order tracking",
    body: "Follow every order from payment through to fulfilment in your account.",
  },
] as const;

const HERO_IMAGE_SIZES = "100vw";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const catalog = new CatalogRepository(await createSupabaseServerClient());
  const [{ error }, products, categories] = await Promise.all([searchParams, catalog.listActive(), catalog.listCategories()]);

  const withImage = products.filter((product): product is StorefrontProduct & { imageUrl: string } => Boolean(product.imageUrl));
  const hero = withImage.find((product) => product.available > 0) ?? withImage[0] ?? null;

  // One representative photo per category: the first in-stock product with an image.
  const tiles = categories.flatMap((category) => {
    const inCategory = withImage.filter((product) => product.category?.slug === category.slug);
    const cover = inCategory.find((product) => product.available > 0) ?? inCategory[0];
    const count = products.filter((product) => product.category?.slug === category.slug).length;
    return cover && count > 0 ? [{ category, cover, count }] : [];
  });

  const newIn = products.slice(0, 8);

  return (
    <>
      {error === "forbidden" ? (
        <Container className="pt-6">
          <Alert variant="destructive" className="rounded-lg border-destructive/30 bg-destructive/5 px-4 py-3">
            <ShieldAlert aria-hidden="true" />
            <AlertTitle>Admins only</AlertTitle>
            <AlertDescription>You don&apos;t have access to the admin area.</AlertDescription>
          </Alert>
        </Container>
      ) : null}

      {/* Hero: full-bleed real catalogue photo. */}
      <section aria-labelledby="hero-heading" className="relative isolate overflow-hidden bg-surface">
        {hero ? (
          <Image
            src={hero.imageUrl}
            alt=""
            fill
            priority
            sizes={HERO_IMAGE_SIZES}
            className="-z-10 object-cover"
          />
        ) : null}
        <div
          aria-hidden="true"
          className={hero ? "absolute inset-0 -z-10 bg-linear-to-r from-black/65 via-black/35 to-black/5" : "hidden"}
        />
        <Container className="flex min-h-[28rem] items-end py-14 sm:min-h-[34rem] sm:py-20 lg:min-h-[40rem] lg:items-center">
          <div className={hero ? "max-w-xl text-white" : "max-w-xl"}>
            <p className={hero ? "text-xs font-medium tracking-[0.08em] text-white/80 uppercase" : "eyebrow"}>
              The FastCart catalogue
            </p>
            <h1 id="hero-heading" className="mt-4 text-4xl leading-[1.05] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
              Everyday goods, considered.
            </h1>
            <p className={hero ? "mt-5 max-w-md text-base text-pretty text-white/85 sm:text-lg" : "mt-5 max-w-md text-base text-pretty text-muted-foreground sm:text-lg"}>
              A small catalogue with live stock and a real checkout flow. Browse, add to cart and pay with a Stripe test card.
            </p>
            <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
              <Link
                href="/products"
                className={
                  hero
                    ? "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-neutral-950 transition-colors hover:bg-white/90 focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none"
                    : "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground hover:bg-primary/85 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                }
              >
                Shop all
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
              {hero ? (
                <Link
                  href={`/products/${hero.id}`}
                  className="inline-flex h-12 items-center justify-center rounded-full px-5 text-sm font-medium text-white ring-1 ring-white/50 transition-colors hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-white/60 focus-visible:outline-none"
                >
                  Pictured: {hero.name}
                </Link>
              ) : null}
            </div>
          </div>
        </Container>
      </section>

      {products.length === 0 ? (
        <Container className="py-16">
          <EmptyState title="Nothing on the shelves yet" description="No products are available right now. Please check back soon." />
        </Container>
      ) : null}

      {tiles.length > 0 ? (
        <section aria-labelledby="categories-heading" className="py-16 sm:py-24">
          <Container className="flex flex-col gap-8">
            <SectionHeading id="categories-heading" eyebrow="Browse" title="Shop by category" action={{ href: "/products", label: "Shop all" }} />
            <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-3">
              {tiles.map(({ category, cover, count }, index) => (
                <li key={category.slug}>
                  <Link
                    href={categoryHref(category.slug)}
                    className="group relative block overflow-hidden rounded-md focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
                  >
                    <ProductMedia
                      src={cover.imageUrl}
                      alt=""
                      aspect="square"
                      zoom
                      priority={index < 3}
                      sizes="(min-width: 1024px) 33vw, 50vw"
                      className="rounded-none"
                    />
                    <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/60 via-black/10 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white sm:p-5">
                      <div>
                        <p className="text-lg font-semibold tracking-tight sm:text-xl">{category.name}</p>
                        <p className="text-xs text-white/80 tabular-nums sm:text-sm">
                          {count} {count === 1 ? "product" : "products"}
                        </p>
                      </div>
                      <ArrowRight aria-hidden="true" className="mb-1 size-5 shrink-0 transition-transform group-hover:translate-x-1" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}

      {newIn.length > 0 ? (
        <section aria-labelledby="new-in-heading" className={tiles.length > 0 ? "pb-16 sm:pb-24" : "py-16 sm:py-24"}>
          <Container className="flex flex-col gap-8">
            <SectionHeading
              id="new-in-heading"
              eyebrow="Just added"
              title="New in"
              description="The latest additions to the catalogue."
              action={{ href: "/products?sort=newest", label: "View all" }}
            />
          </Container>
          {/* Horizontal rail on small screens, grid on large ones. */}
          <div className="mx-auto w-full max-w-7xl lg:px-8">
            <ul className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pt-8 sm:gap-6 sm:scroll-px-6 sm:px-6 lg:grid lg:grid-cols-4 lg:gap-y-10 lg:overflow-visible lg:px-0">
              {newIn.map((product, index) => (
                <li key={product.id} className="flex w-[62%] shrink-0 snap-start min-[480px]:w-[42%] md:w-[30%] lg:w-auto">
                  <ProductCard product={product} priority={tiles.length === 0 && index < 4} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="features-heading" className="border-y bg-surface/60">
        <Container className="py-14 sm:py-16">
          <h2 id="features-heading" className="sr-only">
            How this store works
          </h2>
          <ul className="grid gap-10 sm:grid-cols-3 sm:gap-8">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex flex-col gap-3">
                <Icon aria-hidden="true" className="size-6" strokeWidth={1.5} />
                <p className="font-medium">{title}</p>
                <p className="text-sm text-pretty text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}
