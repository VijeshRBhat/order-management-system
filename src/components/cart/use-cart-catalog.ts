import { useCallback, useEffect, useState } from "react";
import type { CartLineInput, StorefrontProduct } from "@/domain/types";
import type { CartActions } from "@/components/cart/cart-actions";

export type CatalogState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; products: ReadonlyMap<string, StorefrontProduct> };

export type LineProblem = "unavailable" | "out_of_stock" | "exceeds_stock" | null;

export interface CartRow {
  line: CartLineInput;
  product: StorefrontProduct | undefined;
  problem: LineProblem;
}

function lineProblem(line: CartLineInput, product: StorefrontProduct | undefined): LineProblem {
  if (!product) return "unavailable";
  if (product.available <= 0) return "out_of_stock";
  if (line.quantity > product.available) return "exceeds_stock";
  return null;
}

export function problemMessage(
  problem: Exclude<LineProblem, null>,
  product: StorefrontProduct | undefined,
): string {
  switch (problem) {
    case "unavailable":
      return "This product is no longer available. Please remove it.";
    case "out_of_stock":
      return "Out of stock. Please remove it to continue.";
    case "exceeds_stock":
      return `Only ${product?.available ?? 0} left. Please reduce the quantity.`;
  }
}

/** Live availability for the products in the cart, reloadable on demand. */
export function useCartCatalog(
  productIds: readonly string[],
  enabled: boolean,
  loadProducts: CartActions["loadProducts"],
) {
  const [state, setState] = useState<CatalogState>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const idsKey = [...productIds].sort().join(",");

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const ids = idsKey ? idsKey.split(",") : [];
    void loadProducts(ids).then((result) => {
      if (!current) return;
      setState(
        result.ok
          ? { status: "ready", products: new Map(result.data.map((p) => [p.id, p])) }
          : { status: "error", message: result.error },
      );
    });
    return () => {
      current = false;
    };
  }, [idsKey, enabled, version, loadProducts]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { state, reload };
}

/**
 * Joins cart lines with live product data. Only lines that can be bought as
 * they stand count towards the subtotal.
 */
export function summarizeCart(
  lines: readonly CartLineInput[],
  products: ReadonlyMap<string, StorefrontProduct>,
) {
  const rows: CartRow[] = lines.map((line) => {
    const product = products.get(line.productId);
    return { line, product, problem: lineProblem(line, product) };
  });
  const purchasable = rows.flatMap((r) =>
    r.product && r.problem === null ? [{ ...r, product: r.product }] : [],
  );
  const excludedCount = rows.length - purchasable.length;
  const currency = rows.find((r) => r.product)?.product?.currency ?? "gbp";
  const subtotal = purchasable.reduce((sum, r) => sum + r.product.priceMinor * r.line.quantity, 0);
  const purchasableUnits = purchasable.reduce((sum, r) => sum + r.line.quantity, 0);
  return { rows, excludedCount, hasProblems: excludedCount > 0, currency, subtotal, purchasableUnits };
}
