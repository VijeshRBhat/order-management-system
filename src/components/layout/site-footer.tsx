import Link from "next/link";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";
import type { NavCategory } from "@/components/layout/nav-types";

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

export function SiteFooter({ account, adminUrl }: SiteFooterProps) {
  const links: FooterLink[] = [
    { href: "/products", label: "Shop all" },
    ...(account
      ? [
          { href: "/orders", label: "My orders" },
          ...(account.isAdmin && adminUrl ? [{ href: adminUrl, label: "Admin", external: true }] : []),
        ]
      : [{ href: "/sign-in", label: "Sign in" }]),
    { href: "/cart", label: "Cart" },
  ];

  return (
    <footer className="mt-12 border-t bg-surface/60">
      <Container className="flex flex-col items-center gap-3 py-5 sm:flex-row sm:justify-between">
        <Logo className="text-base" />
        <nav aria-label="Footer">
          <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1">
            {links.map((link) => (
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
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} FastCart</p>
      </Container>
    </footer>
  );
}
