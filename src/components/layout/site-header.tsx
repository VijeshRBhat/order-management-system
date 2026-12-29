import Link from "next/link";
import { CartLink } from "@/components/cart/cart-link";
import { NavLink } from "@/components/layout/nav-link";
import { SignOutButton } from "@/components/layout/sign-out-button";
import type { SessionUser } from "@/lib/auth/session";

interface SiteHeaderProps {
  user: SessionUser | null;
  signOutAction: () => Promise<void>;
}

/**
 * Navigation reflects the session for convenience only. Showing or hiding the
 * Admin link is not access control — admin pages and actions verify the role
 * server-side.
 */
export function SiteHeader({ user, signOutAction }: SiteHeaderProps) {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="rounded-md text-lg font-semibold text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
        >
          Order Management System
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
          <NavLink href="/" matchNested={false}>
            Products
          </NavLink>
          {user ? <NavLink href="/orders">My orders</NavLink> : null}
          {user?.role === "admin" ? <NavLink href="/admin">Admin</NavLink> : null}
          <CartLink />
          {user ? (
            <>
              <span className="hidden px-2 text-sm text-zinc-500 sm:inline">
                <span className="sr-only">Signed in as </span>
                {user.displayName ?? user.email}
              </span>
              <SignOutButton action={signOutAction} />
            </>
          ) : (
            <NavLink href="/sign-in">Sign in</NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
