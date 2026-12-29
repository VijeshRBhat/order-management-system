import { LOW_STOCK_THRESHOLD } from "@/domain/cart-limits";
import { cn } from "@/lib/utils";

type Availability = "in-stock" | "low" | "out";

function availabilityOf(available: number): Availability {
  if (available <= 0) return "out";
  if (available <= LOW_STOCK_THRESHOLD) return "low";
  return "in-stock";
}

const TONE: Record<Availability, { text: string; dot: string }> = {
  "in-stock": { text: "text-success-foreground", dot: "bg-success" },
  low: { text: "text-warning-foreground", dot: "bg-warning" },
  out: { text: "text-muted-foreground", dot: "bg-muted-foreground/50" },
};

/** Inline stock line for the product page: coloured dot plus "In stock" / "Only N left" / "Sold out". */
export function StockStatus({ available, className }: { available: number; className?: string }) {
  const state = availabilityOf(available);
  const label =
    state === "out" ? "Sold out" : state === "low" ? `Only ${available} left` : "In stock";
  return (
    <p className={cn("inline-flex items-center gap-2 text-sm font-medium", TONE[state].text, className)}>
      <span aria-hidden="true" className={cn("size-2 rounded-full", TONE[state].dot)} />
      {label}
    </p>
  );
}
