import Link from "next/link";
import { ArrowDown, ArrowRight, PackageOpen, History, ShieldAlert, ShieldCheck, Zap } from "lucide-react";
import { Container } from "@/components/layout/container";
import { HeroCollage, type HeroCollageImage } from "@/components/products/hero-collage";
import { ProductCard } from "@/components/products/product-card";
import { ProductGrid, ProductGridItem } from "@/components/products/product-grid";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

// Availability changes with every order; never serve a cached listing.
export const dynamic = "force-dynamic";

const TRUST_POINTS = [
  { icon: ShieldCheck, title: "Secure Stripe checkout", body: "Payments handled end-to-end by Stripe." },
  { icon: Zap, title: "Real-time stock", body: "Availability updates with every order." },
  { icon: History, title: "Order history", body: "Follow every order from payment to fulfilment." },
] as const;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, products] = await Promise.all([
    searchParams,
    createSupabaseServerClient().then((client) => new CatalogRepository(client).listActive()),
  ]);

  const collage: HeroCollageImage[] = products
    .flatMap((product) => (product.imageUrl ? [{ src: product.imageUrl, alt: product.name }] : []))
    .slice(0, 3);

  return (
    <>
      {error === "forbidden" ? (
        <Container className="pt-6">
          <Alert variant="destructive" className="rounded-xl border-destructive/30 bg-destructive/5 px-4 py-3">
            <ShieldAlert aria-hidden="true" />
            <AlertTitle>Admins only</AlertTitle>
            <AlertDescription>You don&apos;t have access to the admin area.</AlertDescription>
          </Alert>
        </Container>
      ) : null}

      <section aria-labelledby="hero-heading" className="relative isolate overflow-hidden">
        <div aria-hidden="true" className="bg-aurora absolute inset-0 -z-10" />
        <div
          aria-hidden="true"
          className="bg-dots absolute inset-0 -z-10 [mask-image:radial-gradient(70%_60%_at_50%_30%,black,transparent)]"
        />
        <Container className="grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1.1fr_1fr] lg:py-28">
          <div className="flex animate-fade-up flex-col items-start gap-6">
            <span className="glass inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground shadow-soft">
              <span aria-hidden="true" className="bg-brand-gradient size-1.5 rounded-full" />
              Live stock, secure checkout
            </span>
            <h1
              id="hero-heading"
              className="text-4xl leading-[1.05] font-semibold tracking-tighter text-balance sm:text-5xl lg:text-6xl"
            >
              Thoughtfully made goods, <span className="text-gradient">delivered.</span>
            </h1>
            <p className="max-w-lg text-base text-pretty text-muted-foreground sm:text-lg">
              A small, considered collection from Parcel. Live stock, secure checkout, and order
              tracking from cart to doorstep.
            </p>
            <div className="flex w-full flex-col gap-3 min-[420px]:w-auto min-[420px]:flex-row">
              <Button asChild size="lg" className="h-11 rounded-full px-6 shadow-soft">
                <a href="#products">
                  Shop the collection
                  <ArrowDown aria-hidden="true" data-icon="inline-end" />
                </a>
              </Button>
              <Button asChild size="lg" variant="outline" className="glass h-11 rounded-full px-6">
                <Link href="/orders">
                  Track an order
                  <ArrowRight aria-hidden="true" data-icon="inline-end" />
                </Link>
              </Button>
            </div>
          </div>
          <div className="hidden lg:block">
            <HeroCollage images={collage} />
          </div>
        </Container>
      </section>

      <Container>
        <ul
          aria-label="Why shop with Parcel"
          className="grid gap-px overflow-hidden rounded-2xl border bg-border shadow-soft sm:grid-cols-3"
        >
          {TRUST_POINTS.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex items-center gap-4 bg-card px-5 py-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium">{title}</p>
                <p className="text-sm text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>

      <section id="products" aria-labelledby="products-heading" className="scroll-mt-20 py-16 sm:py-24">
        <Container className="flex flex-col gap-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-brand">Shop</p>
              <h2 id="products-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
                The collection
              </h2>
            </div>
            <p className="text-sm text-muted-foreground tabular-nums">
              {products.length} {products.length === 1 ? "product" : "products"}
            </p>
          </div>

          {products.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-3xl border border-dashed bg-card/50 px-6 py-20 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
                <PackageOpen aria-hidden="true" className="size-7" />
              </span>
              <div className="flex flex-col gap-1">
                <p className="font-medium">Nothing on the shelves yet</p>
                <p className="text-sm text-muted-foreground">
                  No products are available right now. Please check back soon.
                </p>
              </div>
            </div>
          ) : (
            <ProductGrid>
              {products.map((product, index) => (
                <ProductGridItem key={product.id} index={index}>
                  <ProductCard product={product} priority={index < 4} />
                </ProductGridItem>
              ))}
            </ProductGrid>
          )}
        </Container>
      </section>
    </>
  );
}
