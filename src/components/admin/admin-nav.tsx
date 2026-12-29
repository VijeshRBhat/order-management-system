"use client";

import {
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  type LucideIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LogoMark } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Dashboard is only current on / itself, not on every admin page. */
  exact?: boolean;
}

const ITEMS: readonly NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/orders", label: "Orders", icon: Receipt },
  { href: "/products", label: "Products", icon: Package },
];

function isCurrent(pathname: string, item: NavItem): boolean {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

const FOCUS_RING =
  "outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/50";

function Brand() {
  return (
    <Link
      href="/"
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-2 py-1.5",
        FOCUS_RING,
      )}
    >
      <LogoMark />
      <span className="flex flex-col leading-tight">
        <span className="font-brand text-base font-normal tracking-wide">
          FastCart
        </span>
        <span className="text-xs text-muted-foreground">Admin console</span>
      </span>
    </Link>
  );
}

/**
 * Admin section links; marks the current section with aria-current. `layoutGroup`
 * keeps the animated active pill of the sidebar and the mobile sheet independent.
 */
function NavLinks({
  layoutGroup,
  onNavigate,
}: {
  layoutGroup: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  return (
    <ul className="flex flex-col gap-1">
      {ITEMS.map((item) => {
        const current = isCurrent(pathname, item);
        const Icon = item.icon;
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={current ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                FOCUS_RING,
                current
                  ? "text-sidebar-accent-foreground"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
              )}
            >
              {current ? (
                <motion.span
                  layoutId={`${layoutGroup}-active`}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 500, damping: 40 }
                  }
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-sidebar-accent ring-1 ring-sidebar-primary/15"
                />
              ) : null}
              <Icon
                aria-hidden="true"
                className={cn(
                  "relative size-4 transition-colors",
                  current
                    ? "text-sidebar-primary"
                    : "text-muted-foreground group-hover:text-sidebar-foreground",
                )}
              />
              <span className="relative">{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Account details shared by the sidebar and the mobile sheet. */
export interface AdminNavProps {
  /** Email of the signed-in admin, shown above the sign-out button. */
  email: string;
  /** Display name from the profile; the email is shown when it is not set. */
  name?: string | null;
  /** Absolute URL of the storefront (a separate deployment and origin). */
  storefrontUrl: string;
  /** POST-only server action; sign-out is never a GET link. */
  signOutAction: () => Promise<void>;
}

const FOOTER_ITEM =
  "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground";

function AccountFooter({
  email,
  name,
  signOutAction,
  onNavigate,
}: AdminNavProps & { onNavigate?: () => void }) {
  return (
    <div className="space-y-1">
      <p
        className="truncate px-3 pb-1 text-xs text-muted-foreground"
        title={email}
      >
        Signed in as{" "}
        <span className="font-medium text-sidebar-foreground">
          {name?.trim() || email}
        </span>
      </p>
      {/* POST to the console's handoff route, which signs this admin in on the storefront. */}
      <form
        method="post"
        action="/storefront-handoff"
        target="_blank"
        onSubmit={onNavigate}
      >
        <button type="submit" className={cn(FOOTER_ITEM, FOCUS_RING)}>
          <ExternalLink aria-hidden="true" className="size-4" />
          View storefront
          <span className="sr-only">
            (opens in a new tab, signed in as you)
          </span>
        </button>
      </form>
      <form action={signOutAction}>
        <button type="submit" className={cn(FOOTER_ITEM, FOCUS_RING)}>
          <LogOut aria-hidden="true" className="size-4" />
          Sign out
        </button>
      </form>
    </div>
  );
}

/** Desktop sidebar (lg and up). */
export function AdminSidebar(props: AdminNavProps) {
  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Brand />
      <nav aria-label="Admin" className="flex-1">
        <p className="px-3 pb-2 text-[0.7rem] font-medium tracking-wider text-muted-foreground uppercase">
          Manage
        </p>
        <NavLinks layoutGroup="sidebar" />
      </nav>
      <div className="space-y-3 border-t border-sidebar-border pt-4">
        <div className="flex items-center justify-between px-3 text-sm text-muted-foreground">
          Dark mode
          <ThemeToggle />
        </div>
        <AccountFooter {...props} />
      </div>
    </div>
  );
}

/** Mobile top bar with the same navigation in a sheet (below lg). */
export function AdminMobileNav(props: AdminNavProps) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <div className="flex items-center justify-between gap-3 border-b bg-sidebar px-4 py-2.5 lg:hidden">
      <Brand />
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Open admin menu">
              <Menu aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 bg-sidebar p-0">
            <SheetHeader className="border-b border-sidebar-border">
              <SheetTitle>FastCart admin</SheetTitle>
              <SheetDescription>Orders, products and stock.</SheetDescription>
            </SheetHeader>
            <nav aria-label="Admin" className="flex-1 px-3">
              <NavLinks layoutGroup="sheet" onNavigate={close} />
            </nav>
            <div className="border-t border-sidebar-border p-3">
              <AccountFooter {...props} onNavigate={close} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
