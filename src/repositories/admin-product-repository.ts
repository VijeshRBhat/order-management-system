import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import type { StockMovementReason, Tables } from "@/lib/database.types";
import {
  DomainError,
  DuplicateSkuError,
  UniqueViolationError,
  fromPostgrestError,
} from "@/lib/errors";
import { productImageUrl } from "@/lib/public-env";
import type { AppSupabaseClient } from "@/lib/supabase/server";

export interface AdminProduct {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceMinor: number;
  currency: string;
  imagePath: string | null;
  imageUrl: string | null;
  active: boolean;
  categoryId: string | null;
  onHand: number;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovement {
  id: number;
  delta: number;
  onHandAfter: number;
  reason: StockMovementReason;
  reference: string | null;
  note: string | null;
  createdAt: string;
}

export interface NewProductInput {
  sku: string;
  name: string;
  description: string;
  priceMinor: number;
  initialStock: number;
  active: boolean;
  /** Optional; null or omitted leaves the product uncategorised. */
  categoryId?: string | null;
}

export interface ProductPatch {
  sku?: string;
  name?: string;
  description?: string;
  priceMinor?: number;
  active?: boolean;
  /** null clears the category; omitted leaves it unchanged. */
  categoryId?: string | null;
}

/** Name Postgres gives the inline `unique` on products.sku. */
const SKU_UNIQUE_CONSTRAINT = "products_sku_key";

const PRODUCT_COLUMNS =
  "id, sku, name, description, price_minor, currency, image_path, active, category_id, created_at, updated_at";

/**
 * Admin data access for products, inventory and stock movements. Runs as the
 * signed-in user: RLS and the admin_* RPC role checks are what grant access.
 */
export class AdminProductRepository {
  constructor(private readonly client: AppSupabaseClient) {}

  async list(): Promise<AdminProduct[]> {
    const [products, inventory] = await Promise.all([
      this.client.from("products").select(PRODUCT_COLUMNS).order("created_at", { ascending: false }),
      this.client.from("inventory").select("product_id, on_hand"),
    ]);
    if (products.error) throw fromPostgrestError(products.error, "admin products list");
    if (inventory.error) throw fromPostgrestError(inventory.error, "admin inventory list");

    const onHandById = new Map(inventory.data.map((row) => [row.product_id, row.on_hand]));
    return products.data.map((row) => this.toProduct(row, onHandById.get(row.id) ?? 0));
  }

  /** Active products with at most `threshold` units on hand, lowest stock first. */
  async listLowStock(threshold: number): Promise<AdminProduct[]> {
    const inventory = await this.client
      .from("inventory")
      .select("product_id, on_hand")
      .lte("on_hand", threshold)
      .order("on_hand")
      .order("product_id");
    if (inventory.error) throw fromPostgrestError(inventory.error, "admin low stock inventory");
    if (inventory.data.length === 0) return [];

    const onHandById = new Map(inventory.data.map((row) => [row.product_id, row.on_hand]));
    const products = await this.client
      .from("products")
      .select(PRODUCT_COLUMNS)
      .in("id", [...onHandById.keys()])
      .eq("active", true);
    if (products.error) throw fromPostgrestError(products.error, "admin low stock products");

    return products.data
      .map((row) => this.toProduct(row, onHandById.get(row.id) ?? 0))
      .sort((a, b) => a.onHand - b.onHand || a.name.localeCompare(b.name));
  }

  async findById(id: string): Promise<AdminProduct | null> {
    const [product, inventory] = await Promise.all([
      this.client.from("products").select(PRODUCT_COLUMNS).eq("id", id).maybeSingle(),
      this.client.from("inventory").select("on_hand").eq("product_id", id).maybeSingle(),
    ]);
    if (product.error) throw fromPostgrestError(product.error, "admin product lookup");
    if (inventory.error) throw fromPostgrestError(inventory.error, "admin inventory lookup");
    return product.data ? this.toProduct(product.data, inventory.data?.on_hand ?? 0) : null;
  }

  async getImagePath(id: string): Promise<string | null> {
    const { data, error } = await this.client
      .from("products")
      .select("image_path")
      .eq("id", id)
      .maybeSingle();
    if (error) throw fromPostgrestError(error, "admin product image lookup");
    if (!data) throw new DomainError("product_not_found", "Product not found.");
    return data.image_path;
  }

  async recentStockMovements(productId: string, limit: number): Promise<StockMovement[]> {
    const { data, error } = await this.client
      .from("stock_movements")
      .select("id, delta, on_hand_after, reason, reference, note, created_at")
      .eq("product_id", productId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit);
    if (error) throw fromPostgrestError(error, "admin stock movements");
    return data.map((row) => ({
      id: row.id,
      delta: row.delta,
      onHandAfter: row.on_hand_after,
      reason: row.reason,
      reference: row.reference,
      note: row.note,
      createdAt: row.created_at,
    }));
  }

  /**
   * Creates the product, its inventory row and the initial movement atomically,
   * then files it under its category (admin_create_product predates categories).
   */
  async create(input: NewProductInput): Promise<string> {
    const { data, error } = await this.client.rpc("admin_create_product", {
      p_sku: input.sku,
      p_name: input.name,
      p_description: input.description,
      p_price_minor: input.priceMinor,
      p_initial_stock: input.initialStock,
      p_active: input.active,
    });
    if (error) throw this.writeError(error, "admin_create_product", input.sku);
    if (input.categoryId) await this.update(data, { categoryId: input.categoryId });
    return data;
  }

  async update(id: string, patch: ProductPatch): Promise<void> {
    const { data, error } = await this.client
      .from("products")
      .update({
        sku: patch.sku,
        name: patch.name,
        description: patch.description,
        price_minor: patch.priceMinor,
        active: patch.active,
        category_id: patch.categoryId,
      })
      .eq("id", id)
      .select("id");
    if (error) throw this.writeError(error, "admin product update", patch.sku);
    if (data.length === 0) throw new DomainError("product_not_found", "Product not found.");
  }

  async setImagePath(id: string, imagePath: string): Promise<void> {
    const { data, error } = await this.client
      .from("products")
      .update({ image_path: imagePath })
      .eq("id", id)
      .select("id");
    if (error) throw fromPostgrestError(error, "admin product image update");
    if (data.length === 0) throw new DomainError("product_not_found", "Product not found.");
  }

  /** Returns the new on-hand quantity. */
  async adjustStock(productId: string, delta: number, note: string): Promise<number> {
    const { data, error } = await this.client.rpc("admin_adjust_stock", {
      p_product_id: productId,
      p_delta: delta,
      p_note: note,
    });
    if (error) throw fromPostgrestError(error, "admin_adjust_stock");
    return data;
  }

  /** Like fromPostgrestError, but a clash on the SKU becomes a field error naming it. */
  private writeError(error: PostgrestError, context: string, sku: string | undefined): DomainError {
    const mapped = fromPostgrestError(error, context);
    return sku !== undefined &&
      mapped instanceof UniqueViolationError &&
      mapped.constraint === SKU_UNIQUE_CONSTRAINT
      ? new DuplicateSkuError(sku)
      : mapped;
  }

  private toProduct(
    row: Tables<"products">,
    onHand: number,
  ): AdminProduct {
    return {
      id: row.id,
      sku: row.sku,
      name: row.name,
      description: row.description,
      priceMinor: row.price_minor,
      currency: row.currency,
      imagePath: row.image_path,
      imageUrl: productImageUrl(row.image_path),
      active: row.active,
      categoryId: row.category_id,
      onHand,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}
