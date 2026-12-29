"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { LogoMark } from "@/components/layout/logo";
import { NavLink } from "@/components/layout/nav-link";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { buttonClass } from "@/components/forms/form-controls";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export interface NavItem {
  href: string;
  label: string;
  matchNested?: boolean;
}

interface MobileNavProps {
  items: NavItem[];
  /** Signed-in account label, or null when signed out. */
  account: string | null;
  signOutAction: () => Promise<void>;
}

/** Hamburger + slide-over navigation for small screens. */
export function MobileNav({ items, account, signOutAction }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="rounded-xl md:hidden">
          <Menu className="size-5" aria-hidden="true" />
          <span className="sr-only">Open menu</span>
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="gap-0 p-0">
        <SheetHeader className="flex-row items-center gap-3 border-b px-5 py-4">
          <LogoMark />
          <div>
            <SheetTitle className="text-base font-semibold">Parcel</SheetTitle>
            <SheetDescription className="text-xs">Thoughtfully made goods, delivered.</SheetDescription>
          </div>
        </SheetHeader>
        <nav aria-label="Mobile" className="flex flex-col gap-1 p-3">
          {items.map((item) => (
            <NavLink key={item.href} href={item.href} matchNested={item.matchNested} variant="sheet" onNavigate={close}>
              {item.label}
            </NavLink>
          ))}
        </nav>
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
            <Link href="/sign-in" onClick={close} className={buttonClass("primary")}>
              Sign in
            </Link>
          )}
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
