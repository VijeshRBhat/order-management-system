import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const SIZES = {
  /** Shared by the header, footer and every full-width page so their edges line up. */
  default: "max-w-7xl",
  narrow: "max-w-3xl",
} as const;

interface ContainerProps {
  className?: string;
  children: ReactNode;
  size?: keyof typeof SIZES;
}

/** Page-width wrapper: every page provides its own container (the root layout does not). */
export function Container({ className, children, size = "default" }: ContainerProps) {
  return <div className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8", SIZES[size], className)}>{children}</div>;
}
