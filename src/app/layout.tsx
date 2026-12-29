import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CartProvider } from "@/components/cart/cart-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { getSessionUser } from "@/lib/auth/session";
import { signOutAction } from "./(auth)/sign-out/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Order Management System", template: "%s | Order Management System" },
  description: "Browse products, check out securely with Stripe, and track your orders.",
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const user = await getSessionUser();

  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased">
        <a
          href="#main-content"
          className="sr-only rounded-md bg-white px-4 py-2 text-sm font-medium text-zinc-900 shadow focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
        >
          Skip to main content
        </a>
        <CartProvider>
          <SiteHeader user={user} signOutAction={signOutAction} />
          <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 focus:outline-none sm:px-6">
            {children}
          </main>
        </CartProvider>
      </body>
    </html>
  );
}
