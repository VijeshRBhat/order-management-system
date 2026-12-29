import Link from "next/link";
import { CartLink } from "@/components/cart/cart-link";
import type { MiniCartActions } from "@/components/cart/mini-cart";
import { buttonClass } from "@/components/forms/form-controls";
import { Container } from "@/components/layout/container";
import { Logo } from "@/components/layout/logo";
import { MobileNav, type NavItem } from "@/components/layout/mobile-nav";
import { NavLink } from "@/components/layout/nav-link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { UserMenu } from "@/components/layout/user-menu";
import type { SessionUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";

interface SiteHeaderProps {
  user: SessionUser | null;
  signOutAction: () => Promise<void>;
  /** Server actions for the header mini-cart, injected by the root layout. */
  cartActions?: MiniCartActions;
}

/**
 * Navigation reflects the session for convenience only. Showing or hiding the
 * Admin link is not access control — admin pages and actions verify the role
 * server-side.
 */
export function SiteHeader({ user, signOutAction, cartActions }: SiteHeaderProps) {
  const items: NavItem[] = [
    { href: "/", label: "Shop", matchNested: false },
    ...(user ? [{ href: "/orders", label: "My orders" }] : []),
    ...(user?.role === "admin" ? [{ href: "/admin", label: "Admin" }] : []),
  ];

  return (
    <header className="glass sticky top-0 z-40 border-b border-border/70">
      <Container className="flex h-16 items-center gap-4">
        <Logo />
        <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
          {items.map((item) => (
            <NavLink key={item.href} href={item.href} matchNested={item.matchNested}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
          <ThemeToggle />
          <CartLink actions={cartActions} signedIn={user !== null} />
          {user ? (
            <UserMenu
              displayName={user.displayName}
              email={user.email}
              isAdmin={user.role === "admin"}
              signOutAction={signOutAction}
            />
          ) : (
            <Link href="/sign-in" className={cn(buttonClass("primary"), "ml-1 hidden h-9 sm:inline-flex")}>
              Sign in
            </Link>
          )}
          <MobileNav items={items} account={user ? (user.displayName ?? user.email) : null} signOutAction={signOutAction} />
        </div>
      </Container>
    </header>
  );
}
