import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Righteous } from "next/font/google";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { adminEnv } from "@admin/lib/env";
import { Providers } from "./providers";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });
const brandFont = Righteous({ subsets: ["latin"], weight: "400", variable: "--font-brand" });

export const metadata: Metadata = {
  title: { default: "FastCart Admin", template: "%s · FastCart Admin" },
  description: "Order, product and inventory management for FastCart.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfaf7" },
    { media: "(prefers-color-scheme: dark)", color: "#14131c" },
  ],
};

export default function AdminRootLayout({ children }: Readonly<{ children: ReactNode }>) {
  // Fail closed on a misconfigured deployment (key names only, never values).
  adminEnv();

  return (
    <html lang="en" suppressHydrationWarning className={cn(geistSans.variable, geistMono.variable, brandFont.variable)}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <a
          href="#main-content"
          className="sr-only rounded-md bg-background px-4 py-2 text-sm font-medium shadow focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Skip to main content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
