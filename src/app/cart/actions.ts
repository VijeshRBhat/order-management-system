"use server";

import { z } from "zod";
import { idSchema } from "@/domain/ids";
import { CART_LIMITS } from "@/domain/cart-limits";
import type { StorefrontProduct } from "@/domain/types";
import { runAction, type ActionResult } from "@/lib/action-result";
import { ValidationError } from "@/lib/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

const productIdsSchema = z.array(idSchema).max(CART_LIMITS.maxLines);

/** Live price and availability for the products in the visitor's cart (public data). */
export async function loadCartProductsAction(
  productIds: unknown,
): Promise<ActionResult<StorefrontProduct[]>> {
  return runAction("loadCartProducts", async () => {
    const parsed = productIdsSchema.safeParse(productIds);
    if (!parsed.success) throw new ValidationError("Your cart contains invalid items.");
    return new CatalogRepository(await createSupabaseServerClient()).getByIds(parsed.data);
  });
}
