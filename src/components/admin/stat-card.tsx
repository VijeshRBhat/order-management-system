import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  brand: "bg-brand/10 text-brand",
  success: "bg-success/12 text-success-foreground",
  warning: "bg-warning/15 text-warning-foreground",
  info: "bg-info/12 text-info-foreground",
} as const;

/** KPI tile for the admin dashboard. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  delayMs = 0,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: LucideIcon;
  tone: keyof typeof TONES;
  /** Stagger offset for the entrance animation. */
  delayMs?: number;
}) {
  return (
    <div
      className="group relative animate-fade-up overflow-hidden rounded-2xl border bg-card p-5 shadow-soft transition-shadow duration-300 hover:shadow-lift"
      style={{ animationDelay: `${delayMs}ms` }}
    >
      <dt className="flex items-start justify-between gap-3 text-sm font-medium text-muted-foreground">
        {label}
        <span aria-hidden="true" className={cn("grid size-9 shrink-0 place-items-center rounded-xl", TONES[tone])}>
          <Icon className="size-4.5" />
        </span>
      </dt>
      <dd className="mt-2 space-y-1">
        <span className="block text-3xl font-semibold tracking-tight tabular-nums">{value}</span>
        {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
      </dd>
    </div>
  );
}
