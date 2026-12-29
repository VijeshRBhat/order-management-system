"use client";

import { ExternalLink, Menu } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LogoMark } from "@/components/layout/logo";
import { categoryHref, type NavCategory } from "@/components/layout/nav-types";
import { NavLink } from "@/components/layout/nav-link";
import { SearchForm } from "@/components/layout/search-form";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { buttonClass } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

interface MobileNavProps {
  categories: readonly NavCategory[];
  /** Signed-in account label, or null when signed out. */
  account: string | null;
  /** External admin app URL, shown only for admins. */
  adminUrl?: string | null;
  signOutAction: () => Promise<void>;
}

/** Hamburger + slide-over navigation for small screens: search, categories, account. */
export function MobileNav({ categories, account, adminUrl, signOutAction }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="-ml-2 rounded-full md:hidden">
          <Menu className="size-5" aria-hidden="true" />
          <span className="sr-only">Open menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[88vw] max-w-sm gap-0 p-0">
        <SheetHeader className="flex-row items-center gap-3 border-b px-5 py-4">
          <LogoMark />
          <div>
            <SheetTitle className="font-brand text-lg font-normal tracking-wide">FastCart</SheetTitle>
            <SheetDescription className="sr-only">Site navigation</SheetDescription>
          </div>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto p-4">
          {/* Submitting navigates away; close the sheet so it doesn't linger over the results. */}
          <SearchForm id="mobile-search" onSubmit={close} />
          <nav aria-label="Shop" className="flex flex-col gap-0.5">
            <p className="eyebrow px-3 pb-2">Shop</p>
            <NavLink href="/products" variant="sheet" onNavigate={close}>
              Shop all
            </NavLink>
            {categories.map((category) => (
              <NavLink key={category.slug} href={categoryHref(category.slug)} variant="sheet" onNavigate={close}>
                {category.name}
              </NavLink>
            ))}
          </nav>
          <nav aria-label="Account" className="flex flex-col gap-0.5">
            <p className="eyebrow px-3 pb-2">Account</p>
            {account ? (
              <NavLink href="/orders" variant="sheet" onNavigate={close}>
                My orders
              </NavLink>
            ) : null}
            <NavLink href="/cart" variant="sheet" onNavigate={close}>
              Cart
            </NavLink>
            {account && adminUrl ? (
              <a
                href={adminUrl}
                rel="noopener"
                className="flex h-11 items-center gap-2 rounded-md px-3 text-[0.95rem] text-foreground/80 hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                Admin dashboard
                <ExternalLink aria-hidden="true" className="size-3.5 text-muted-foreground" />
                <span className="sr-only">(opens the admin app)</span>
              </a>
            ) : null}
          </nav>
        </div>
        <SheetFooter className="border-t p-4">
          {account ? (
            <>
              <p className="truncate text-sm text-muted-foreground">
                <span className="sr-only">Signed in as </span>
                {account}
              </p>
              <SignOutButton action={signOutAction} />
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <Link href="/sign-in" onClick={close} className={buttonClass("primary")}>
                Sign in
              </Link>
              <Link href="/sign-up" onClick={close} className={buttonClass("secondary")}>
                Create account
              </Link>
            </div>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
