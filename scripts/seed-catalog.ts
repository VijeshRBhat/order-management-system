/**
 * Bring a live project's catalogue up to scripts/lib/catalog-data.ts, using
 * the service role. Safe to run against production and idempotent:
 *
 * - categories are upserted by slug (name, description, sort order);
 * - products missing by id are created with their inventory row and an
 *   `initial_stock` movement; a product whose SKU is already taken by another
 *   id is reported and skipped;
 * - existing products are never modified, except that one with no category is
 *   filed under its catalogue category. Their name, price, stock and
 *   visibility stay as they are, and a category set by an admin is kept.
 *
 * Images are linked separately by `npm run seed:images`.
 *   npm run seed:catalog
 */
import { createClient } from "@supabase/supabase-js";
import { CATEGORIES, PRODUCTS } from "./lib/catalog-data";
import { readAdminEnv } from "./lib/seed-env";

async function main(): Promise<void> {
  const env = readAdminEnv();
  // Untyped client: the app's Database type deliberately exposes no direct
  // inserts on products/inventory, which only this service-role script does.
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Categories.
  const { data: categoryRows, error: categoryError } = await supabase
    .from("categories")
    .upsert(
      CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, description: c.description, sort_order: c.sortOrder })),
      { onConflict: "slug" },
    )
    .select("id, slug");
  if (categoryError) throw new Error(`Upserting categories: ${categoryError.message}`);
  const categoryId = new Map((categoryRows as { id: string; slug: string }[]).map((r) => [r.slug, r.id]));
  console.log(`Categories: ${categoryId.size} upserted.`);

  // 2. Products.
  const { data: existingRows, error: existingError } = await supabase
    .from("products")
    .select("id, sku, category_id");
  if (existingError) throw new Error(`Listing products: ${existingError.message}`);
  const existing = existingRows as { id: string; sku: string; category_id: string | null }[];
  const byId = new Map(existing.map((p) => [p.id, p]));
  const skuOwner = new Map(existing.map((p) => [p.sku, p.id]));

  const counts = { created: 0, categorised: 0, unchanged: 0, skipped: 0 };
  for (const product of PRODUCTS) {
    const wantedCategory = categoryId.get(product.category);
    if (!wantedCategory) throw new Error(`Unknown category ${product.category} for ${product.sku}`);
    const current = byId.get(product.id);

    if (current) {
      if (current.category_id === null) {
        const { error } = await supabase
          .from("products")
          .update({ category_id: wantedCategory })
          .eq("id", product.id)
          .is("category_id", null);
        if (error) throw new Error(`Categorising ${product.sku}: ${error.message}`);
        console.log(`  filed     ${product.sku} under ${product.category}`);
        counts.categorised += 1;
      } else {
        if (current.category_id !== wantedCategory) {
          console.log(`  keep      ${product.sku} (category set by an admin)`);
        }
        counts.unchanged += 1;
      }
      await ensureInventory(product.id, product.stock, product.sku);
      continue;
    }

    const owner = skuOwner.get(product.sku);
    if (owner) {
      console.log(`  skip      ${product.sku} (SKU already used by product ${owner})`);
      counts.skipped += 1;
      continue;
    }

    const { error: insertError } = await supabase.from("products").insert({
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      price_minor: product.priceMinor,
      currency: "gbp",
      active: product.active,
      category_id: wantedCategory,
    });
    if (insertError) throw new Error(`Creating ${product.sku}: ${insertError.message}`);
    await ensureInventory(product.id, product.stock, product.sku);
    console.log(`  created   ${product.sku} (${product.stock} in stock)`);
    counts.created += 1;
  }

  console.log(
    `Products: ${counts.created} created, ${counts.categorised} categorised, ` +
      `${counts.unchanged} unchanged, ${counts.skipped} skipped.`,
  );

  /**
   * Creates the inventory row and its opening movement if the product has no
   * inventory yet (a fresh product, or a previous run that stopped half way).
   * Never touches an existing inventory row.
   */
  async function ensureInventory(productId: string, stock: number, sku: string): Promise<void> {
    const { data: inventory, error } = await supabase
      .from("inventory")
      .select("product_id")
      .eq("product_id", productId)
      .maybeSingle();
    if (error) throw new Error(`Reading inventory for ${sku}: ${error.message}`);
    if (inventory) return;

    const { error: inventoryError } = await supabase
      .from("inventory")
      .insert({ product_id: productId, on_hand: stock });
    if (inventoryError) throw new Error(`Creating inventory for ${sku}: ${inventoryError.message}`);
    if (stock > 0) {
      const { error: movementError } = await supabase.from("stock_movements").insert({
        product_id: productId,
        delta: stock,
        on_hand_after: stock,
        reason: "initial_stock",
        reference: "seed",
        note: "Opening stock",
      });
      if (movementError) throw new Error(`Recording opening stock for ${sku}: ${movementError.message}`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(`seed-catalog failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
