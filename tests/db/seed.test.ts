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
