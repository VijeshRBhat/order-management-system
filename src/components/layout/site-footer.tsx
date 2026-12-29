import { Lock } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";

const COLUMNS = [
  {
    title: "Shop",
    links: [
      { href: "/", label: "All products" },
      { href: "/cart", label: "Your cart" },
      { href: "/orders", label: "Order history" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/sign-in", label: "Sign in" },
      { href: "/sign-up", label: "Create an account" },
      { href: "/forgot-password", label: "Reset password" },
    ],
  },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border/70 bg-muted/40">
      <Container className="py-12">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
          <div className="max-w-xs space-y-3">
            <Logo />
            <p className="text-sm leading-relaxed text-muted-foreground">
              Thoughtfully made goods, delivered. Considered objects for everyday life, shipped with care.
            </p>
          </div>
          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={`Footer ${column.title.toLowerCase()}`} className="space-y-3">
              <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">{column.title}</h2>
              <ul className="space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Parcel. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5" aria-hidden="true" />
            Payments secured by Stripe · Test mode
          </p>
        </div>
      </Container>
    </footer>
  );
}
