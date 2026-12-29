"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface NavLinkProps {
  href: string;
  children: ReactNode;
  /** Treat nested routes (e.g. /orders/123) as part of this section. */
  matchNested?: boolean;
  /** "bar": underlined text link for the header; "sheet": full-width row for the mobile menu. */
  variant?: "bar" | "sheet";
  onNavigate?: () => void;
  className?: string;
}

export function NavLink({ href, children, matchNested = true, variant = "bar", onNavigate, className }: NavLinkProps) {
  const pathname = usePathname();
  const active = pathname === href || (matchNested && href !== "/" && pathname.startsWith(`${href}/`));

  if (variant === "sheet") {
    return (
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-11 items-center rounded-md px-3 text-[0.95rem] text-foreground/80 transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground",
          className,
        )}
      >
        {children}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative inline-flex h-11 items-center text-sm whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:after:bg-ring",
        "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-left after:scale-x-0 after:bg-foreground after:transition-transform hover:after:scale-x-100 focus-visible:after:scale-x-100",
        active ? "font-medium text-foreground after:scale-x-100" : "text-muted-foreground hover:text-foreground",
        className,
      )}
    >
      {children}
    </Link>
  );
}
