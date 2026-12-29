import type { ReactNode } from "react";

/**
 * Responsive product grid. Items fade up in a short stagger using a CSS
 * animation (no JavaScript needed, so server-rendered cards are never stuck
 * invisible; reduced-motion users get the end state via globals.css).
 */
export function ProductGrid({ children }: { children: ReactNode }) {
  return (
    <ul className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</ul>
  );
}

export function ProductGridItem({ children, index = 0 }: { children: ReactNode; index?: number }) {
  return (
    <li className="flex animate-fade-up" style={{ animationDelay: `${Math.min(index, 12) * 50}ms` }}>
      {children}
    </li>
  );
}
