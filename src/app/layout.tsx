import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import type { NavCategory } from "@/components/layout/nav-types";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type { MiniCartActions } from "@/components/cart/mini-cart";
import { Providers } from "@/components/providers";
import { getSessionUser } from "@/lib/auth/session";
import { publicEnv } from "@/lib/public-env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { CatalogRepository } from "@/repositories/catalog-repository";
import { signOutAction } from "./(auth)/sign-out/actions";
import { loadCartProductsAction } from "./cart/actions";
import { startCheckoutAction } from "./checkout/actions";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: { default: "FastCart — everyday essentials, delivered fast", template: "%s · FastCart" },
  description:
    "A demo storefront: browse a live catalogue, check out with Stripe in test mode, and track your orders.",
};

const MINI_CART_ACTIONS: MiniCartActions = {
  loadProducts: loadCartProductsAction,
  startCheckout: startCheckoutAction,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfbf9" },
    { media: "(prefers-color-scheme: dark)", color: "#151412" },
  ],
};

/** Navigation must never take the whole site down: on failure the category nav is simply omitted. */
async function loadNavCategories(): Promise<NavCategory[]> {
  try {
    const categories = await new CatalogRepository(await createSupabaseServerClient()).listCategories();
    return categories.map(({ slug, name }) => ({ slug, name }));
  } catch (error) {
    // Let Next.js control-flow signals (dynamic rendering, redirects) through.
    unstable_rethrow(error);
    console.error("[layout] category nav unavailable", error);
    return [];
  }
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const [user, categories] = await Promise.all([getSessionUser(), loadNavCategories()]);
  const adminUrl = user?.role === "admin" ? publicEnv.adminUrl : null;

  return (
    <html lang="en" suppressHydrationWarning className={cn(geistSans.variable, geistMono.variable)}>
      <body className="flex min-h-screen flex-col bg-background font-sans text-foreground antialiased">
        <a
          href="#main-content"
          className="sr-only rounded-md bg-background text-foreground px-4 py-2 text-sm font-medium shadow focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Skip to main content
        </a>
        <Providers>
          <AnnouncementBar />
          <SiteHeader
            user={user}
            signOutAction={signOutAction}
            cartActions={MINI_CART_ACTIONS}
            categories={categories}
            adminUrl={adminUrl}
          />
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            {children}
          </main>
          <SiteFooter
            account={user ? { isAdmin: user.role === "admin" } : null}
            categories={categories}
            adminUrl={adminUrl}
          />
        </Providers>
      </body>
    </html>
  );
}
