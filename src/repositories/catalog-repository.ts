import type { StorefrontProduct } from "@/domain/types";
import type { Database } from "@/lib/database.types";
import { fromPostgrestError } from "@/lib/errors";
import { productImageUrl } from "@/lib/public-env";
import type { AppSupabaseClient } from "@/lib/supabase/server";

type StorefrontRow = Database["public"]["Functions"]["get_storefront_products"]["Returns"][number];

/**
 * Read-only access to the public catalogue. Goes through the
 * get_storefront_products RPC, which exposes active products and their
 * available quantity without granting anonymous users access to inventory.
 */
export class CatalogRepository {
  constructor(private readonly client: AppSupabaseClient) {}

  async listActive(): Promise<StorefrontProduct[]> {
    return this.fetch(null, "catalog.listActive");
  }

  async getById(id: string): Promise<StorefrontProduct | null> {
    const [product] = await this.fetch([id], "catalog.getById");
    return product ?? null;
  }

  /** Active products among `ids`; unknown or inactive ids are simply absent. */
  async getByIds(ids: readonly string[]): Promise<StorefrontProduct[]> {
    if (ids.length === 0) return [];
    return this.fetch([...new Set(ids)], "catalog.getByIds");
  }

  private async fetch(ids: string[] | null, context: string): Promise<StorefrontProduct[]> {
    const { data, error } = await this.client.rpc("get_storefront_products", {
      p_product_ids: ids,
    });
    if (error) throw fromPostgrestError(error, context);
    return (data ?? []).map(toStorefrontProduct);
  }
}

function toStorefrontProduct(row: StorefrontRow): StorefrontProduct {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    description: row.description,
    priceMinor: row.price_minor,
    currency: row.currency,
    imageUrl: productImageUrl(row.image_path),
    available: row.available,
  };
}
