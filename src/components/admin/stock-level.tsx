import { cn } from "@/lib/utils";

/** At or below this many units a product counts as low stock across the admin. */
export const LOW_STOCK_THRESHOLD = 5;

/** On-hand quantity with a coloured dot: out of stock, low, or healthy. */
export function StockLevel({ onHand, className }: { onHand: number; className?: string }) {
  const state = onHand === 0 ? "out" : onHand <= LOW_STOCK_THRESHOLD ? "low" : "ok";
  return (
    <span className={cn("inline-flex items-center gap-2 tabular-nums", className)}>
      <span
        aria-hidden="true"
        className={cn(
          "size-2 rounded-full ring-4",
          state === "out" && "bg-destructive ring-destructive/15",
          state === "low" && "bg-warning ring-warning/20",
          state === "ok" && "bg-success ring-success/15",
        )}
      />
      <span className={cn(state === "out" && "font-medium text-destructive")}>{onHand}</span>
      {state === "ok" ? null : (
        <span className="text-xs text-muted-foreground">{state === "out" ? "Out of stock" : "Low"}</span>
      )}
    </span>
  );
}
