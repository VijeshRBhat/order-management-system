import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { contractError, expectDbError, TestDatabase } from "./harness";

/**
 * PGlite is a single connection, so two truly concurrent transactions cannot
 * be raced here. Instead we verify (a) the last-unit outcome sequentially and
 * (b) that the functions take the row locks that make it safe under real
 * concurrency. See tests/db/README.md.
 */

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.close();
});

async function functionSource(signature: string): Promise<string> {
  const { rows } = await db.pg.query<{ src: string }>(
    "select pg_get_functiondef($1::regprocedure) as src",
    [signature],
  );
  return rows[0].src.toLowerCase().replace(/\s+/g, " ");
}

test("only one buyer gets the last unit", async () => {
  const [first, second] = await Promise.all([db.createUser(), db.createUser()]);
  const p = await db.createProduct({ stock: 1 });

  await db.createOrder(first.id, [{ product_id: p.id, quantity: 1 }]);
  const detail = await expectDbError(
    db.createOrder(second.id, [{ product_id: p.id, quantity: 1 }]),
    contractError("insufficient_stock"),
  );
  assert.equal(detail?.available, 0);
  assert.equal(await db.onHand(p.id), 0);
});

test("the last unit becomes available again once the holder's order is cancelled", async () => {
  const [first, second] = await Promise.all([db.createUser(), db.createUser()]);
  const p = await db.createProduct({ stock: 1 });
  const held = await db.createOrder(first.id, [{ product_id: p.id, quantity: 1 }]);

  await db.asService((tx) => tx.query("select public.cancel_order_system($1, 'expired')", [held.order_id]));
  await db.createOrder(second.id, [{ product_id: p.id, quantity: 1 }]);
  assert.equal(await db.onHand(p.id), 0);
});

test("inventory can never go negative (check constraint)", async () => {
  const p = await db.createProduct({ stock: 0 });
  await expectDbError(
    db.pg.query("update public.inventory set on_hand = on_hand - 1 where product_id = $1", [p.id]),
    { message: /inventory_on_hand_check/, code: "23514" },
  );
});

test("create_order locks inventory rows FOR UPDATE in product_id order and serialises per user", async () => {
  const src = await functionSource("public.create_order(jsonb)");
  assert.match(src, /for update of inv/);
  assert.match(src, /group by 1 order by 1/);
  assert.match(src, /pg_advisory_xact_lock/);
});

test("state transitions and stock adjustments lock their rows", async () => {
  assert.match(await functionSource("public._transition_order(uuid, public.order_status, public.status_change_source, uuid, text)"), /for update/);
  assert.match(await functionSource("public.apply_stripe_event(text, text, uuid, text, text, integer, text)"), /for update/);
  assert.match(await functionSource("public.admin_adjust_stock(uuid, integer, text)"), /for update/);
});

test("the stock-release loop iterates in product_id order (same lock order as create_order)", async () => {
  const src = await functionSource("public._release_order_stock(uuid, uuid)");
  assert.match(src, /order by product_id/);
});
