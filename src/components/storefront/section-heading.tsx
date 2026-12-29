import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  /** Used for aria-labelledby on the enclosing section. */
  id?: string;
  title: ReactNode;
  /** Small uppercase label above the title. */
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** Optional "View all" style link shown on the right. */
  action?: { href: string; label: string };
  /** Heading level; defaults to h2. */
  as?: "h1" | "h2" | "h3";
  className?: string;
}

/** Consistent section title row: eyebrow, title, optional description and trailing link. */
export function SectionHeading({ id, title, eyebrow, description, action, as: Tag = "h2", className }: SectionHeadingProps) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-3", className)}>
      <div className="flex max-w-2xl flex-col gap-2">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <Tag id={id} className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {title}
        </Tag>
        {description ? <p className="text-sm text-pretty text-muted-foreground sm:text-base">{description}</p> : null}
      </div>
      {action ? (
        <Link
          href={action.href}
          className="group inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          {action.label}
          <ArrowRight aria-hidden="true" className="size-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}
