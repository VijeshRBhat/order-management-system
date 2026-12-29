import { LOW_STOCK_THRESHOLD } from "@/domain/cart-limits";

function availabilityLabel(available: number): string {
  if (available <= 0) return "Out of stock";
  if (available <= LOW_STOCK_THRESHOLD) return `Only ${available} left`;
  return "In stock";
}

export function AvailabilityBadge({ available }: { available: number }) {
  const tone =
    available <= 0
      ? "bg-zinc-100 text-zinc-700 ring-zinc-300"
      : available <= LOW_STOCK_THRESHOLD
        ? "bg-amber-100 text-amber-900 ring-amber-300"
        : "bg-emerald-100 text-emerald-900 ring-emerald-300";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${tone}`}
    >
      {availabilityLabel(available)}
    </span>
  );
}
