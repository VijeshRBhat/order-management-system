import { formatMoney } from "@/domain/money";
import { cn } from "@/lib/utils";

interface PriceProps {
  /** Integer minor units (e.g. pence). */
  amountMinor: number;
  /** ISO 4217 code, any case. */
  currency: string;
  className?: string;
}

/** Formatted price with tabular figures. Server- and client-safe. */
export function Price({ amountMinor, currency, className }: PriceProps) {
  return (
    <span data-slot="price" className={cn("font-medium tabular-nums", className)}>
      {formatMoney(amountMinor, currency)}
    </span>
  );
}
