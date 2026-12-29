import { LOW_STOCK_THRESHOLD } from "@/domain/cart-limits";
import { cn } from "@/lib/utils";

/** Compact, honest stock note for cards: "Sold out", "Only N left", or nothing when plentiful. */
export function AvailabilityNote({ available, className }: { available: number; className?: string }) {
  if (available > LOW_STOCK_THRESHOLD) return null;
  const soldOut = available <= 0;
  return (
    <p className={cn("text-xs font-medium", soldOut ? "text-muted-foreground" : "text-warning-foreground", className)}>
      {soldOut ? "Sold out" : `Only ${available} left`}
    </p>
  );
}
