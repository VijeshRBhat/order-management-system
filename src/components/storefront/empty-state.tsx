import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  /** Actions or suggestions under the text. */
  children?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, children, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-4 rounded-lg border border-dashed px-6 py-16 text-center sm:py-20", className)}>
      {Icon ? (
        <span className="flex size-12 items-center justify-center rounded-full bg-surface text-muted-foreground">
          <Icon aria-hidden="true" className="size-6" strokeWidth={1.5} />
        </span>
      ) : null}
      <div className="flex max-w-md flex-col gap-1.5">
        <p className="text-base font-medium">{title}</p>
        {description ? <p className="text-sm text-pretty text-muted-foreground">{description}</p> : null}
      </div>
      {children}
    </div>
  );
}
