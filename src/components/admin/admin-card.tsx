import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Titled admin surface: a labelled <section> with a header row (title, description,
 * optional action) and unpadded body, so tables can run edge to edge.
 */
export function AdminCard({
  title,
  description,
  action,
  children,
  className,
  style,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  const headingId = `card-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section
      aria-labelledby={headingId}
      className={cn("overflow-hidden rounded-2xl border bg-card text-card-foreground shadow-soft", className)}
      style={style}
    >
      <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
        <div className="min-w-0 space-y-0.5">
          <h2 id={headingId} className="font-semibold tracking-tight">
            {title}
          </h2>
          {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
