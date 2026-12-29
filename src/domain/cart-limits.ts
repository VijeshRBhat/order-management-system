/**
 * Cart / checkout limits. The database (create_order) enforces the same
 * bounds; these mirror them so the UI and boundary validation fail early.
 */
export const CART_LIMITS = {
  maxLines: 20,
  maxQuantityPerLine: 100,
} as const;

/** Stock at or below this level is shown as "Only N left". */
export const LOW_STOCK_THRESHOLD = 5;

/** Largest quantity a customer can select for a product with `available` units. */
export function maxSelectableQuantity(available: number): number {
  return Math.max(0, Math.min(available, CART_LIMITS.maxQuantityPerLine));
}
