import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { TestDatabase, type CreatedProduct } from "./harness";

interface StorefrontRow {
  id: string;
  sku: string;
  price_minor: number;
  available: number;
}

let db: TestDatabase;
let inStock: CreatedProduct;
let soldOut: CreatedProduct;
let hidden: CreatedProduct;

before(async () => {
  db = await TestDatabase.create();
  inStock = await db.createProduct({ stock: 7, priceMinor: 450 });
  soldOut = await db.createProduct({ stock: 0 });
  hidden = await db.createProduct({ stock: 3, active: false });
});

after(async () => {
  await db.close();
});

async function storefront(productIds: string[] | null = null): Promise<StorefrontRow[]> {
  return db.asAnon(async (tx) => {
    const { rows } = await tx.query<StorefrontRow>(
      "select id, sku, price_minor, available from public.get_storefront_products($1::uuid[])",
      [productIds],
    );
    return rows;
  });
}

test("anon sees availability for active products only", async () => {
  const rows = await storefront();
  const byId = new Map(rows.map((r) => [r.id, r]));
  assert.deepEqual(byId.get(inStock.id), { id: inStock.id, sku: inStock.sku, price_minor: 450, available: 7 });
  assert.equal(byId.get(soldOut.id)?.available, 0);
  assert.equal(byId.has(hidden.id), false);
});

test("filtering by ids still hides inactive products", async () => {
  const rows = await storefront([inStock.id, hidden.id]);
  assert.deepEqual(rows.map((r) => r.id), [inStock.id]);
});

test("availability reflects reservations", async () => {
  const user = await db.createUser();
  await db.createOrder(user.id, [{ product_id: inStock.id, quantity: 2 }]);
  const [row] = await storefront([inStock.id]);
  assert.equal(row.available, 5);
});

test("authenticated customers can call it too", async () => {
  const user = await db.createUser();
  const rows = await db.asCustomer(user.id, async (tx) =>
    (await tx.query<{ id: string }>("select id from public.get_storefront_products()")).rows,
  );
  assert.ok(rows.some((r) => r.id === inStock.id));
});
