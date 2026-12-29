import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import type { MiniCartActions } from "@/components/cart/mini-cart";
import { Providers } from "@/components/providers";
import { getSessionUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { signOutAction } from "./(auth)/sign-out/actions";
import { loadCartProductsAction } from "./cart/actions";
import { startCheckoutAction } from "./checkout/actions";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: { default: "Parcel — thoughtfully made goods", template: "%s · Parcel" },
  description: "Browse products, check out securely with Stripe, and track your orders.",
};

const MINI_CART_ACTIONS: MiniCartActions = {
  loadProducts: loadCartProductsAction,
  startCheckout: startCheckoutAction,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#14131c" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const user = await getSessionUser();

  return (
    <html lang="en" suppressHydrationWarning className={cn(geistSans.variable, geistMono.variable)}>
      <body className="flex min-h-screen flex-col bg-background font-sans text-foreground antialiased">
        <a
          href="#main-content"
          className="sr-only rounded-md bg-background px-4 py-2 text-sm font-medium shadow focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Skip to main content
        </a>
        <Providers>
          <SiteHeader user={user} signOutAction={signOutAction} cartActions={MINI_CART_ACTIONS} />
          <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
            {children}
          </main>
          <SiteFooter account={user ? { isAdmin: user.role === "admin" } : null} />
        </Providers>
      </body>
    </html>
  );
}
