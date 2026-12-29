"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { maxSelectableQuantity } from "@/domain/cart-limits";
import { formatMoney } from "@/domain/money";
import type { CartLineInput, StorefrontProduct } from "@/domain/types";
import { AbandonCheckoutNotice } from "@/components/cart/abandon-checkout-notice";
import type { CartActions } from "@/components/cart/cart-actions";
import { CheckoutButton } from "@/components/cart/checkout-button";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityInput } from "@/components/cart/quantity-input";
import { ProductImage } from "@/components/products/product-image";

type CatalogState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; products: ReadonlyMap<string, StorefrontProduct> };

type LineProblem = "unavailable" | "out_of_stock" | "exceeds_stock" | null;

function lineProblem(line: CartLineInput, product: StorefrontProduct | undefined): LineProblem {
  if (!product) return "unavailable";
  if (product.available <= 0) return "out_of_stock";
  if (line.quantity > product.available) return "exceeds_stock";
  return null;
}

function problemMessage(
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
function useCartCatalog(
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

export function CartView({
  signedIn,
  abandonedOrderId,
  actions,
}: {
  signedIn: boolean;
  abandonedOrderId: string | null;
  actions: CartActions;
}) {
  const cart = useCart();
  // Captured once: the notice stays mounted after the query string is removed.
  const [abandoned] = useState(abandonedOrderId);
  const { state, reload } = useCartCatalog(
    cart.lines.map((l) => l.productId),
    cart.hydrated,
    actions.loadProducts,
  );

  const notice = abandoned ? <AbandonCheckoutNotice orderId={abandoned} abandonCheckout={actions.abandonCheckout} /> : null;

  if (!cart.hydrated || (state.status === "loading" && cart.lines.length > 0)) {
    return (
      <div className="flex flex-col gap-4">
        {notice}
        <p role="status" className="text-zinc-600">
          Loading your cart…
        </p>
      </div>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        {notice}
        <p className="text-zinc-700">Your cart is empty.</p>
        <Link
          href="/"
          className="w-fit font-medium text-zinc-900 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
        >
          Browse products
        </Link>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="flex flex-col gap-4">
        {notice}
        <p role="alert" className="text-red-700">
          {state.message}
        </p>
        <button
          type="button"
          onClick={reload}
          className="w-fit rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
        >
          Try again
        </button>
      </div>
    );
  }

  const products = state.status === "ready" ? state.products : new Map<string, StorefrontProduct>();
  const rows = cart.lines.map((line) => {
    const product = products.get(line.productId);
    return { line, product, problem: lineProblem(line, product) };
  });
  // Only lines that can be bought as they stand count towards the subtotal.
  const purchasable = rows.flatMap((r) => (r.product && r.problem === null ? [{ ...r, product: r.product }] : []));
  const excludedCount = rows.length - purchasable.length;
  const hasProblems = excludedCount > 0;
  const currency = rows.find((r) => r.product)?.product?.currency ?? "gbp";
  const subtotal = purchasable.reduce((sum, r) => sum + r.product.priceMinor * r.line.quantity, 0);

  return (
    <div className="flex flex-col gap-6">
      {notice}
      <ul
        className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white"
        aria-label="Cart items"
      >
        {rows.map(({ line, product, problem }) => {
          const problemId = `cart-problem-${line.productId}`;
          const name = product?.name ?? "Unavailable product";
          return (
            <li
              key={line.productId}
              className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center"
            >
              <div className="w-20 shrink-0">
                <ProductImage src={product?.imageUrl ?? null} alt={name} sizes="80px" />
              </div>
              <div className="flex flex-1 flex-col gap-1">
                {product ? (
                  <Link
                    href={`/products/${product.id}`}
                    className="font-medium text-zinc-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
                  >
                    {name}
                  </Link>
                ) : (
                  <span className="font-medium text-zinc-900">{name}</span>
                )}
                {product ? (
                  <span className="text-sm text-zinc-700">
                    {formatMoney(product.priceMinor, product.currency)} each
                  </span>
                ) : null}
                {problem ? (
                  <p id={problemId} role="alert" className="text-sm font-medium text-red-700">
                    {problemMessage(problem, product)}
                  </p>
                ) : null}
              </div>
              <div className="flex items-end gap-3">
                {product && product.available > 0 ? (
                  <QuantityInput
                    label={`Quantity for ${name}`}
                    hideLabel
                    value={line.quantity}
                    max={Math.max(maxSelectableQuantity(product.available), line.quantity)}
                    invalid={problem !== null}
                    describedBy={problem ? problemId : undefined}
                    onChange={(quantity) => cart.setQuantity(line.productId, quantity)}
                  />
                ) : null}
                <button
                  type="button"
                  onClick={() => cart.remove(line.productId)}
                  aria-label={`Remove ${name} from cart`}
                  className="h-9 rounded-md px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col items-end gap-3">
        <p className="text-lg font-semibold text-zinc-900">
          Subtotal: {formatMoney(subtotal, currency)}
        </p>
        {hasProblems ? (
          <p className="text-sm text-zinc-700">
            Excludes {excludedCount} {excludedCount === 1 ? "item" : "items"} that can&apos;t be bought as
            they are.
          </p>
        ) : null}
        <p className="text-xs text-zinc-600">Prices and stock are confirmed when you check out.</p>
        {signedIn ? (
          <CheckoutButton
            lines={cart.lines}
            disabled={hasProblems}
            onStockError={reload}
            startCheckout={actions.startCheckout}
          />
        ) : (
          <Link
            href="/sign-in?next=/cart"
            className="inline-flex h-11 items-center justify-center rounded-md bg-zinc-900 px-5 text-sm font-semibold text-white hover:bg-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:ring-offset-2"
          >
            Sign in to check out
          </Link>
        )}
        {hasProblems ? (
          <p className="text-sm text-red-700">Fix the highlighted items before checking out.</p>
        ) : null}
      </div>
    </div>
  );
}
