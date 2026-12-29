"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface NavLinkProps {
  href: string;
  children: ReactNode;
  /** Treat nested routes (e.g. /orders/123) as part of this section. */
  matchNested?: boolean;
}

export function NavLink({ href, children, matchNested = true }: NavLinkProps) {
  const pathname = usePathname();
  const active = pathname === href || (matchNested && href !== "/" && pathname.startsWith(`${href}/`));

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className="rounded-md px-2 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none aria-[current=page]:bg-zinc-100 aria-[current=page]:text-zinc-900"
    >
      {children}
    </Link>
  );
}
