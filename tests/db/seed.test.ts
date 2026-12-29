import assert from "node:assert/strict";
import { test } from "node:test";
import { TestDatabase } from "./harness";

test("supabase/seed.sql applies on top of the migrations", { skip: !TestDatabase.seedExists() && "supabase/seed.sql not found" }, async () => {
  const db = await TestDatabase.create();
  try {
    await db.applySeed();
    const rows = await db.asAnon(async (tx) => (await tx.query("select id from public.get_storefront_products()")).rows);
    assert.ok(rows.length > 0, "seed should create at least one active product");
  } finally {
    await db.close();
  }
});

test("supabase/seed.sql matches scripts/lib/catalog-data.ts", { skip: !TestDatabase.seedExists() && "supabase/seed.sql not found" }, async () => {
  const { CATEGORIES, PRODUCTS } = await import("../../scripts/lib/catalog-data");
  const db = await TestDatabase.create();
  try {
    await db.applySeed();
    await db.applySeed(); // idempotent
    const categories = (
      await db.pg.query<{ slug: string; name: string; description: string; sort_order: number }>(
        "select slug, name, description, sort_order from public.categories order by sort_order",
      )
    ).rows;
    assert.deepEqual(
      categories,
      CATEGORIES.map((c) => ({ slug: c.slug, name: c.name, description: c.description, sort_order: c.sortOrder })),
    );

    const products = (
      await db.pg.query<Record<string, unknown>>(
        `select p.id, p.sku, p.name, p.description, p.price_minor, p.active, c.slug as category, i.on_hand,
                (select count(*)::int from public.stock_movements m
                 where m.product_id = p.id and m.reason = 'initial_stock') as movements
         from public.products p
         join public.categories c on c.id = p.category_id
         join public.inventory i on i.product_id = p.id
         order by p.id`,
      )
    ).rows;
    assert.deepEqual(
      products,
      [...PRODUCTS]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((p) => ({
          id: p.id,
          sku: p.sku,
          name: p.name,
          description: p.description,
          price_minor: p.priceMinor,
          active: p.active,
          category: p.category,
          on_hand: p.stock,
          movements: p.stock > 0 ? 1 : 0,
        })),
    );
  } finally {
    await db.close();
  }
});
