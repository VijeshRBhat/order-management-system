"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface NavLinkProps {
  href: string;
  children: ReactNode;
  /** Treat nested routes (e.g. /orders/123) as part of this section. */
  matchNested?: boolean;
  /** "bar": compact pill for the header; "sheet": full-width row for the mobile menu. */
  variant?: "bar" | "sheet";
  onNavigate?: () => void;
}

export function NavLink({ href, children, matchNested = true, variant = "bar", onNavigate }: NavLinkProps) {
  const pathname = usePathname();
  const active = pathname === href || (matchNested && href !== "/" && pathname.startsWith(`${href}/`));

  if (variant === "sheet") {
    return (
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className="flex h-11 items-center rounded-xl px-3 text-base font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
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
        "relative isolate rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {active ? (
        <motion.span
          layoutId="site-nav-active"
          aria-hidden="true"
          className="absolute inset-0 -z-10 rounded-lg bg-muted ring-1 ring-border"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      ) : null}
      {children}
    </Link>
  );
}
