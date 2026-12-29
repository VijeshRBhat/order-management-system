import type { Category, StorefrontProduct } from "@/domain/types";
import type { Database } from "@/lib/database.types";
import { fromPostgrestError } from "@/lib/errors";
import { productImageUrl } from "@/lib/public-env";
import type { AppSupabaseClient } from "@/lib/supabase/server";

type StorefrontRow = Database["public"]["Functions"]["get_storefront_products"]["Returns"][number];

/**
 * Read-only access to the public catalogue. Goes through the
 * get_storefront_products RPC, which exposes active products and their
 * available quantity without granting anonymous users access to inventory.
 * Categories are public and read straight from the table.
 */
export class CatalogRepository {
  constructor(private readonly client: AppSupabaseClient) {}

  async listActive(): Promise<StorefrontProduct[]> {
    return this.fetch(null, "catalog.listActive");
  }

  /** Active products filed under `slug`; empty when the category does not exist. */
  async listByCategory(slug: string): Promise<StorefrontProduct[]> {
    const products = await this.fetch(null, "catalog.listByCategory");
    return products.filter((product) => product.category?.slug === slug);
  }

  /** All categories, in display order. */
  async listCategories(): Promise<Category[]> {
    const { data, error } = await this.client
      .from("categories")
      .select("id, slug, name, description, sort_order")
      .order("sort_order")
      .order("name");
    if (error) throw fromPostgrestError(error, "catalog.listCategories");
    return data.map(toCategory);
  }

  /** Storefront categories: only those with at least one active product, so emptied ones disappear. */
  async listShopCategories(): Promise<Category[]> {
    const [categories, { data, error }] = await Promise.all([
      this.listCategories(),
      this.client.from("products").select("category_id").eq("active", true).not("category_id", "is", null),
    ]);
    if (error) throw fromPostgrestError(error, "catalog.listShopCategories");
    const used = new Set(data.map((row) => row.category_id));
    return categories.filter((category) => used.has(category.id));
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
    category:
      row.category_slug !== null && row.category_name !== null
        ? { slug: row.category_slug, name: row.category_name }
        : null,
  };
}

function toCategory(row: {
  id: string;
  slug: string;
  name: string;
  description: string;
  sort_order: number;
}): Category {
  return { id: row.id, slug: row.slug, name: row.name, description: row.description, sortOrder: row.sort_order };
}
