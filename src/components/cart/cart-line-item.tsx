"use client";

import { AlertTriangle, Trash2 } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { maxSelectableQuantity } from "@/domain/cart-limits";
import { useCart } from "@/components/cart/cart-provider";
import { QuantityInput } from "@/components/cart/quantity-input";
import { problemMessage, type CartRow } from "@/components/cart/use-cart-catalog";
import { Price } from "@/components/storefront/price";
import { ProductMedia } from "@/components/storefront/product-media";
import { cn } from "@/lib/utils";

/**
 * One cart line: image, name, unit price, quantity stepper (capped at live
 * stock), remove, and any stock problem. `compact` is the mini-cart layout;
 * `wrapLink` lets the mini-cart close its sheet when a product link is used.
 */
export function CartLineItem({
  row,
  compact = false,
  wrapLink = (link) => link,
}: {
  row: CartRow;
  compact?: boolean;
  wrapLink?: (link: ReactNode) => ReactNode;
}) {
  const cart = useCart();
  const { line, product, problem } = row;
  const name = product?.name ?? "Unavailable product";
  const problemId = `cart-problem-${compact ? "mini-" : ""}${line.productId}`;
  const href = product ? `/products/${product.id}` : null;

  const image = (
    <ProductMedia
      src={product?.imageUrl ?? null}
      alt=""
      aspect="square"
      sizes={compact ? "80px" : "(min-width: 640px) 128px, 96px"}
      imageClassName={cn(problem && "opacity-60")}
    />
  );

  return (
    <div className={cn("flex gap-4", compact ? "py-4" : "py-6")}>
      <div className={cn("shrink-0", compact ? "w-20" : "w-24 sm:w-32")}>
        {href ? wrapLink(
          <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
            {image}
          </Link>,
        ) : image}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            {product?.category && !compact ? (
              <p className="text-xs text-muted-foreground">{product.category.name}</p>
            ) : null}
            {href ? (
              wrapLink(
                <Link
                  href={href}
                  className={cn(
                    "rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    compact ? "line-clamp-2 text-sm" : "text-base",
                  )}
                >
                  {name}
                </Link>,
              )
            ) : (
              <span className="font-medium text-muted-foreground">{name}</span>
            )}
            {product ? (
              <p className="text-sm text-muted-foreground">
                <Price amountMinor={product.priceMinor} currency={product.currency} className="font-normal" />
                {line.quantity > 1 ? " each" : null}
              </p>
            ) : null}
          </div>
          {product ? (
            <Price
              amountMinor={product.priceMinor * line.quantity}
              currency={product.currency}
              className={cn(
                "shrink-0 text-right",
                compact ? "text-sm" : "text-base",
                problem && "text-muted-foreground line-through",
              )}
            />
          ) : null}
        </div>

        {problem ? (
          <p
            id={problemId}
            role="alert"
            className="flex items-start gap-1.5 rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs font-medium text-destructive"
          >
            <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            {problemMessage(problem, product)}
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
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
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => cart.remove(line.productId)}
            aria-label={`Remove ${name} from cart`}
            className="inline-flex h-10 items-center gap-1.5 rounded-md px-2 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-destructive hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Remove
          </button>
        </div>
      </div>
    </div>
  );
}
