import { Badge } from "@/components/ui/badge";
import { LOW_STOCK_THRESHOLD } from "@/domain/cart-limits";
import { cn } from "@/lib/utils";

type Availability = "in-stock" | "low" | "out";

function availabilityOf(available: number): Availability {
  if (available <= 0) return "out";
  if (available <= LOW_STOCK_THRESHOLD) return "low";
  return "in-stock";
}

const TONE: Record<Availability, { badge: string; dot: string }> = {
  "in-stock": {
    badge: "border-success/25 bg-success/10 text-success-foreground",
    dot: "bg-success",
  },
  low: {
    badge: "border-warning/40 bg-warning/15 text-warning-foreground",
    dot: "bg-warning",
  },
  out: {
    badge: "border-border bg-muted text-muted-foreground",
    dot: "bg-muted-foreground/50",
  },
};

export function AvailabilityBadge({
  available,
  className,
}: {
  available: number;
  className?: string;
}) {
  const state = availabilityOf(available);
  const tone = TONE[state];
  const label =
    state === "out" ? "Out of stock" : state === "low" ? `Only ${available} left` : "In stock";

  return (
    <Badge variant="outline" className={cn("h-6 gap-1.5 px-2.5", tone.badge, className)}>
      <span aria-hidden="true" className="relative flex size-1.5">
        {state === "low" ? (
          <span
            className={cn(
              "absolute inline-flex size-full animate-ping rounded-full opacity-60",
              tone.dot,
            )}
          />
        ) : null}
        <span className={cn("relative inline-flex size-1.5 rounded-full", tone.dot)} />
      </span>
      {label}
    </Badge>
  );
}

/**
 * Decorative stock meter shown next to the badge when stock is low. The badge
 * already announces the exact count, so the bar is hidden from assistive tech.
 */
export function LowStockMeter({ available }: { available: number }) {
  if (availabilityOf(available) !== "low") return null;
  const percent = Math.max(8, Math.round((available / LOW_STOCK_THRESHOLD) * 100));

  return (
    <div aria-hidden="true" className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-linear-to-r from-warning to-brand-2"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
