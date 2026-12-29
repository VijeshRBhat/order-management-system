import { UserRound } from "lucide-react";
import Link from "next/link";
import { CartLink } from "@/components/cart/cart-link";
import type { MiniCartActions } from "@/components/cart/mini-cart";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NavLink } from "@/components/layout/nav-link";
import { categoryHref, type NavCategory } from "@/components/layout/nav-types";
import { SearchForm } from "@/components/layout/search-form";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import type { SessionUser } from "@/lib/auth/session";

interface SiteHeaderProps {
  user: SessionUser | null;
  signOutAction: () => Promise<void>;
  /** Server actions for the header mini-cart, injected by the root layout. */
  cartActions?: MiniCartActions;
  /** Storefront categories; the category row is omitted when empty. */
  categories?: readonly NavCategory[];
  /** External admin app URL (shown to admins only). */
  adminUrl?: string | null;
}

/**
 * Sticky storefront header: logo, search, account, cart, and a category row.
 * Navigation reflects the session for convenience only; showing the admin
 * link is not access control (the admin app verifies the role server-side).
 */
export function SiteHeader({ user, signOutAction, cartActions, categories = [], adminUrl }: SiteHeaderProps) {
  const isAdmin = user?.role === "admin";

  return (
    <header className="glass sticky top-0 z-40 border-b border-border/80">
      <Container className="flex h-16 items-center gap-3 sm:gap-6">
        <MobileNav
          categories={categories}
          account={user ? (user.displayName ?? user.email) : null}
          adminUrl={isAdmin ? adminUrl : null}
          signOutAction={signOutAction}
        />
        <Logo />
        <SearchForm id="header-search" className="mx-auto hidden max-w-md md:block" />
        <div className="ml-auto flex items-center gap-0.5 sm:gap-1 md:ml-0">
          <ThemeToggle />
          {user ? (
            <UserMenu
              displayName={user.displayName}
              email={user.email}
              isAdmin={isAdmin}
              adminUrl={adminUrl}
              signOutAction={signOutAction}
            />
          ) : (
            <Link
              href="/sign-in"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <UserRound aria-hidden="true" className="size-[1.1rem]" />
              <span className="hidden sm:inline">Sign in</span>
              <span className="sr-only sm:hidden">Sign in</span>
            </Link>
          )}
          <CartLink actions={cartActions} signedIn={user !== null} />
        </div>
      </Container>
      <Container className="hidden md:block">
        <nav aria-label="Categories" className="scrollbar-none -mb-px flex items-center gap-7 overflow-x-auto">
          <NavLink href="/products">Shop all</NavLink>
          {categories.map((category) => (
            <NavLink key={category.slug} href={categoryHref(category.slug)}>
              {category.name}
            </NavLink>
          ))}
          {user ? (
            <NavLink href="/orders" className="ml-auto">
              My orders
            </NavLink>
          ) : null}
        </nav>
      </Container>
    </header>
  );
}
