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

async function expire(orderId: string): Promise<void> {
  await db.pg.query(
    "update public.orders set reservation_expires_at = now() - interval '1 minute' where id = $1",
    [orderId],
  );
}

async function lastHistory(orderId: string): Promise<{ source: string; actor_id: string | null; note: string }> {
  const { rows } = await db.pg.query<{ source: string; actor_id: string | null; note: string }>(
    `select source::text, actor_id, note from public.order_status_history
     where order_id = $1 order by created_at desc, id desc limit 1`,
    [orderId],
  );
  return rows[0];
}

describe("create_order releases expired reservations", () => {
  test("the caller's own expired orders no longer count toward the pending cap", async () => {
    const user = await db.createUser();
    const product = await db.createProduct({ stock: 10 });
    const held = [];
    for (let i = 0; i < 3; i += 1) {
      held.push(await db.createOrder(user.id, [{ product_id: product.id, quantity: 1 }]));
    }
    await expectDbError(
      db.createOrder(user.id, [{ product_id: product.id, quantity: 1 }]),
      contractError("too_many_pending_orders"),
    );

    for (const order of held) await expire(order.order_id);
    const fresh = await db.createOrder(user.id, [{ product_id: product.id, quantity: 1 }]);

    for (const order of held) {
      assert.equal(await db.orderStatus(order.order_id), "cancelled");
      const entry = await lastHistory(order.order_id);
      assert.equal(entry.source, "system");
      assert.match(entry.note, /Reservation expired/);
    }
    assert.equal(await db.orderStatus(fresh.order_id), "pending_payment");
    // 3 released, 1 newly reserved.
    assert.equal(await db.onHand(product.id), 9);
  });

  test("another customer's expired order holding the last unit is released for this buyer", async () => {
    const [holder, buyer] = await Promise.all([db.createUser(), db.createUser()]);
    const product = await db.createProduct({ stock: 1 });
    const held = await db.createOrder(holder.id, [{ product_id: product.id, quantity: 1 }]);
    assert.equal(await db.onHand(product.id), 0);

    await expectDbError(
      db.createOrder(buyer.id, [{ product_id: product.id, quantity: 1 }]),
      contractError("insufficient_stock"),
    );

    await expire(held.order_id);
    const bought = await db.createOrder(buyer.id, [{ product_id: product.id, quantity: 1 }]);

    assert.equal(await db.orderStatus(held.order_id), "cancelled");
    assert.equal(await db.orderStatus(bought.order_id), "pending_payment");
    assert.equal(await db.onHand(product.id), 0);
    const movements = await db.count(
      "select 1 from public.stock_movements where product_id = $1 and reason = 'order_released' and reference = $2",
      [product.id, held.order_id],
    );
    assert.equal(movements, 1);
  });

  test("orders that have not expired, or are for other products, are left alone", async () => {
    const [holder, buyer] = await Promise.all([db.createUser(), db.createUser()]);
    const [shared, other] = await Promise.all([
      db.createProduct({ stock: 5 }),
      db.createProduct({ stock: 5 }),
    ]);
    const live = await db.createOrder(holder.id, [{ product_id: shared.id, quantity: 1 }]);
    const unrelated = await db.createOrder(holder.id, [{ product_id: other.id, quantity: 1 }]);
    await expire(unrelated.order_id);

    await db.createOrder(buyer.id, [{ product_id: shared.id, quantity: 1 }]);

    assert.equal(await db.orderStatus(live.order_id), "pending_payment");
    assert.equal(await db.orderStatus(unrelated.order_id), "pending_payment");
  });

  test("a failed checkout rolls the releases back with it", async () => {
    const [holder, buyer] = await Promise.all([db.createUser(), db.createUser()]);
    const product = await db.createProduct({ stock: 1 });
    const held = await db.createOrder(holder.id, [{ product_id: product.id, quantity: 1 }]);
    await expire(held.order_id);

    await expectDbError(
      db.createOrder(buyer.id, [{ product_id: product.id, quantity: 5 }]),
      contractError("insufficient_stock"),
    );

    assert.equal(await db.orderStatus(held.order_id), "pending_payment");
    assert.equal(await db.onHand(product.id), 0);
  });

  test("a late paid event for a lazily expired order is a conflict (refunded by the app)", async () => {
    const user = await db.createUser();
    const product = await db.createProduct({ stock: 3, priceMinor: 500 });
    const held = await db.createOrder(user.id, [{ product_id: product.id, quantity: 1 }]);
    await expire(held.order_id);
    await db.createOrder(user.id, [{ product_id: product.id, quantity: 1 }]);
    assert.equal(await db.orderStatus(held.order_id), "cancelled");

    const outcome = await db.applyStripeEvent({
      id: "evt_late_paid_after_lazy_expiry",
      type: "checkout.session.completed",
      orderId: held.order_id,
      action: "mark_paid",
      paymentIntentId: "pi_late_1",
      amountMinor: 500,
      currency: "gbp",
    });
    assert.equal(outcome, "conflict");
    assert.equal(await db.orderStatus(held.order_id), "cancelled");
  });

  test("the release helper is not callable through the API", async () => {
    const { rows } = await db.pg.query<{ anon: boolean; authenticated: boolean }>(
      `select has_function_privilege('anon', 'public._release_expired_reservations(uuid, uuid[])', 'execute') as anon,
              has_function_privilege('authenticated', 'public._release_expired_reservations(uuid, uuid[])', 'execute') as authenticated`,
    );
    assert.deepEqual(rows[0], { anon: false, authenticated: false });
  });
});

describe("cancel_order_system records who cancelled", () => {
  test("customer cancellations are recorded with source customer and the customer as actor", async () => {
    const user = await db.createUser();
    const product = await db.createProduct({ stock: 2 });
    const order = await db.createOrder(user.id, [{ product_id: product.id, quantity: 1 }]);

    await db.asService((tx) =>
      tx.query("select public.cancel_order_system($1, 'Cancelled by the customer', null, 'customer', $2)", [
        order.order_id,
        user.id,
      ]),
    );

    const entry = await lastHistory(order.order_id);
    assert.deepEqual(entry, { source: "customer", actor_id: user.id, note: "Cancelled by the customer" });
    assert.equal(await db.onHand(product.id), 2);
  });

  test("the two-argument form still records system", async () => {
    const user = await db.createUser();
    const product = await db.createProduct({ stock: 2 });
    const order = await db.createOrder(user.id, [{ product_id: product.id, quantity: 1 }]);
    await db.asService((tx) => tx.query("select public.cancel_order_system($1, 'Reservation expired')", [order.order_id]));
    assert.equal((await lastHistory(order.order_id)).source, "system");
  });

  test("admin and webhook sources are refused", async () => {
    const user = await db.createUser();
    const product = await db.createProduct({ stock: 2 });
    const order = await db.createOrder(user.id, [{ product_id: product.id, quantity: 1 }]);
    for (const source of ["admin", "stripe_webhook"]) {
      await expectDbError(
        db.asService((tx) =>
          tx.query(`select public.cancel_order_system($1, 'x', null, '${source}')`, [order.order_id]),
        ),
        contractError("invalid_source"),
      );
    }
  });
});
