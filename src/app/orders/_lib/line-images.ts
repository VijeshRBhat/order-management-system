import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { OrderLine } from "@/domain/types";
import type { AppSupabaseClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

/**
 * Current catalogue images for an order's products, keyed by product id.
 * Order lines are snapshots (name and price as charged) and carry no image,
 * so this is display-only: products that are now inactive or missing simply
 * have no entry, and a lookup failure degrades to placeholders.
 */
export async function loadLineImages(
  supabase: AppSupabaseClient,
  items: readonly OrderLine[],
): Promise<Record<string, string | null>> {
  try {
    const products = await new CatalogRepository(supabase).getByIds(items.map((item) => item.productId));
    return Object.fromEntries(products.map((product) => [product.id, product.imageUrl]));
  } catch (error) {
    unstable_rethrow(error);
    return {};
  }
}
