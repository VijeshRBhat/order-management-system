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
    <footer className="mt-16 border-t bg-surface/60">
      <Container className="py-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
          <div className="max-w-xs space-y-2">
            <Logo />
            <p className="text-sm text-muted-foreground">Everyday essentials, delivered fast.</p>
          </div>
          <div className="flex flex-wrap gap-x-12 gap-y-6">
            {columns.map((column) => (
              <nav key={column.title} aria-label={`Footer: ${column.title}`} className="space-y-2">
                <h2 className="eyebrow text-foreground">{column.title}</h2>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5">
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
        </div>
        <p className="mt-6 border-t pt-4 text-xs text-muted-foreground">
          © {new Date().getFullYear()} FastCart. All rights reserved.
        </p>
      </Container>
    </footer>
  );
}
