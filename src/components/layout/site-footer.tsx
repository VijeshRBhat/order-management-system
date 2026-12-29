import { Lock } from "lucide-react";
import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";
import { categoryHref, type NavCategory } from "@/components/layout/nav-types";

interface FooterLink {
  href: string;
  label: string;
  external?: boolean;
}

interface SiteFooterProps {
  /** null for signed-out visitors; signed-in users never see sign-in/sign-up links. */
  account: { isAdmin: boolean } | null;
  categories?: readonly NavCategory[];
  /** External admin app URL (listed for admins only). */
  adminUrl?: string | null;
}

const LINK_CLASS =
  "rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

export function SiteFooter({ account, categories = [], adminUrl }: SiteFooterProps) {
  const shopLinks: FooterLink[] = [
    { href: "/products", label: "Shop all" },
    ...categories.map((category) => ({ href: categoryHref(category.slug), label: category.name })),
  ];
  const helpLinks: FooterLink[] = account
    ? [
        { href: "/orders", label: "My orders" },
        { href: "/cart", label: "Cart" },
        ...(account.isAdmin && adminUrl ? [{ href: adminUrl, label: "Admin dashboard", external: true }] : []),
      ]
    : [
        { href: "/sign-in", label: "Sign in" },
        { href: "/sign-up", label: "Create an account" },
        { href: "/forgot-password", label: "Reset password" },
        { href: "/cart", label: "Cart" },
      ];
  const columns = [
    { title: "Shop", links: shopLinks },
    { title: account ? "Your account" : "Help", links: helpLinks },
  ];

  return (
    <footer className="mt-24 border-t bg-surface/60">
      <Container className="py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr]">
          <div className="max-w-sm space-y-4">
            <Logo />
            <p className="text-sm leading-relaxed text-muted-foreground">
              FastCart is a demonstration storefront built to show an order management system end to end: a live
              catalogue with real stock, Stripe checkout in test mode, and order tracking. No real orders are
              fulfilled.
            </p>
          </div>
          {columns.map((column) => (
            <nav key={column.title} aria-label={`Footer: ${column.title}`} className="space-y-4">
              <h2 className="eyebrow text-foreground">{column.title}</h2>
              <ul className="space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    {link.external ? (
                      <a href={link.href} rel="noopener" className={LINK_CLASS}>
                        {link.label}
                      </a>
                    ) : (
                      <Link href={link.href} className={LINK_CLASS}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-14 flex flex-col gap-3 border-t pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} FastCart. A demo project; product photos are used for illustration.</p>
          <p className="inline-flex items-center gap-1.5">
            <Lock className="size-3.5" aria-hidden="true" />
            Payments processed by Stripe in test mode
          </p>
        </div>
      </Container>
    </footer>
  );
}
