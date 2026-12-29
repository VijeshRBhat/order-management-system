import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { contractError, expectDbError, TestDatabase } from "./harness";

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.close();
});

async function expireBy(orderId: string, interval: string): Promise<void> {
  await db.pg.query(`update public.orders set reservation_expires_at = now() - interval '${interval}' where id = $1`, [
    orderId,
  ]);
}

async function attachSession(orderId: string): Promise<void> {
  await db.pg.query("update public.orders set stripe_checkout_session_id = $2 where id = $1", [
    orderId,
    `cs_test_${orderId.slice(0, 8)}`,
  ]);
}

describe("lazy expiry leaves orders with a Checkout session to the cron", () => {
  test("an expired order with a session keeps its stock (its payment may still be arriving)", async () => {
    const [holder, buyer] = await Promise.all([db.createUser(), db.createUser()]);
    const product = await db.createProduct({ stock: 1 });
    const held = await db.createOrder(holder.id, [{ product_id: product.id, quantity: 1 }]);
    await attachSession(held.order_id);
    await expireBy(held.order_id, "10 minutes");

    await expectDbError(
      db.createOrder(buyer.id, [{ product_id: product.id, quantity: 1 }]),
      contractError("insufficient_stock"),
    );
    assert.equal(await db.orderStatus(held.order_id), "pending_payment");
    assert.equal(await db.onHand(product.id), 0);
  });

  test("an order with a session that expired more than a day ago is released", async () => {
    const [holder, buyer] = await Promise.all([db.createUser(), db.createUser()]);
    const product = await db.createProduct({ stock: 1 });
    const held = await db.createOrder(holder.id, [{ product_id: product.id, quantity: 1 }]);
    await attachSession(held.order_id);
    await expireBy(held.order_id, "25 hours");

    const fresh = await db.createOrder(buyer.id, [{ product_id: product.id, quantity: 1 }]);
    assert.equal(await db.orderStatus(held.order_id), "cancelled");
    assert.equal(await db.orderStatus(fresh.order_id), "pending_payment");
    assert.equal(await db.onHand(product.id), 0);
  });

  test("a sessionless expired order is still released at once, across several products", async () => {
    const [h1, h2, buyer] = await Promise.all([db.createUser(), db.createUser(), db.createUser()]);
    const [p, q] = await Promise.all([db.createProduct({ stock: 1 }), db.createProduct({ stock: 1 })]);
    const o1 = await db.createOrder(h1.id, [{ product_id: q.id, quantity: 1 }]);
    const o2 = await db.createOrder(h2.id, [{ product_id: p.id, quantity: 1 }]);
    await expireBy(o1.order_id, "1 minute");
    await expireBy(o2.order_id, "1 minute");

    const fresh = await db.createOrder(buyer.id, [
      { product_id: q.id, quantity: 1 },
      { product_id: p.id, quantity: 1 },
    ]);
    assert.equal(await db.orderStatus(o1.order_id), "cancelled");
    assert.equal(await db.orderStatus(o2.order_id), "cancelled");
    assert.equal(await db.orderStatus(fresh.order_id), "pending_payment");
    assert.equal(await db.onHand(p.id), 0);
    assert.equal(await db.onHand(q.id), 0);
  });
});
