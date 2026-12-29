import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { contractError, expectDbError, TestDatabase, type CreatedOrder, type Executor } from "./harness";

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.close();
});

function callCreateOrder(userId: string | null, items: unknown) {
  const run = (tx: Executor) =>
    tx.query<CreatedOrder>("select * from public.create_order($1::jsonb)", [JSON.stringify(items)]);
  return userId === null ? db.asUser(null, "authenticated", run) : db.asCustomer(userId, run);
}

describe("create_order: happy path", () => {
  test("prices from the database, snapshots lines, reserves stock, logs history", async () => {
    const user = await db.createUser();
    const a = await db.createProduct({ priceMinor: 1250, stock: 5 });
    const b = await db.createProduct({ priceMinor: 300, stock: 2 });

    const order = await db.createOrder(user.id, [
      { product_id: a.id, quantity: 2 },
      { product_id: b.id, quantity: 1 },
    ]);
    assert.equal(order.total_minor, 2 * 1250 + 300);
    assert.equal(order.currency, "gbp");

    const header = await db.pg.query<{
      status: string;
      user_id: string;
      customer_email: string;
      reservation_window_ok: boolean;
    }>(
      `select status, user_id, customer_email,
              reservation_expires_at between now() + interval '34 minutes' and now() + interval '36 minutes'
                as reservation_window_ok
       from public.orders where id = $1`,
      [order.order_id],
    );
    assert.deepEqual(header.rows[0], {
      status: "pending_payment",
      user_id: user.id,
      customer_email: user.email,
      reservation_window_ok: true,
    });

    const items = await db.pg.query(
      `select product_id, sku, product_name, unit_price_minor, quantity, line_total_minor
       from public.order_items where order_id = $1 order by unit_price_minor desc`,
      [order.order_id],
    );
    assert.deepEqual(items.rows, [
      { product_id: a.id, sku: a.sku, product_name: `Product ${a.sku}`, unit_price_minor: 1250, quantity: 2, line_total_minor: 2500 },
      { product_id: b.id, sku: b.sku, product_name: `Product ${b.sku}`, unit_price_minor: 300, quantity: 1, line_total_minor: 300 },
    ]);

    assert.equal(await db.onHand(a.id), 3);
    assert.equal(await db.onHand(b.id), 1);

    const movements = await db.pg.query(
      `select product_id, delta, on_hand_after, reason, reference, actor_id
       from public.stock_movements where reference = $1 order by product_id`,
      [order.order_id],
    );
    assert.deepEqual(
      movements.rows,
      [
        { product_id: a.id, delta: -2, on_hand_after: 3, reason: "order_reserved", reference: order.order_id, actor_id: user.id },
        { product_id: b.id, delta: -1, on_hand_after: 1, reason: "order_reserved", reference: order.order_id, actor_id: user.id },
      ].sort((x, y) => (x.product_id < y.product_id ? -1 : 1)),
    );

    const history = await db.pg.query(
      "select from_status, to_status, source, actor_id from public.order_status_history where order_id = $1",
      [order.order_id],
    );
    assert.deepEqual(history.rows, [{ from_status: null, to_status: "pending_payment", source: "customer", actor_id: user.id }]);
  });

  test("snapshot is unaffected by later price changes", async () => {
    const user = await db.createUser();
    const p = await db.createProduct({ priceMinor: 500 });
    const order = await db.createOrder(user.id, [{ product_id: p.id, quantity: 1 }]);
    await db.pg.query("update public.products set price_minor = 9999, name = 'Renamed' where id = $1", [p.id]);
    const { rows } = await db.pg.query<{ unit_price_minor: number; product_name: string }>(
      "select unit_price_minor, product_name from public.order_items where order_id = $1",
      [order.order_id],
    );
    assert.deepEqual(rows[0], { unit_price_minor: 500, product_name: `Product ${p.sku}` });
  });

  test("ignores client-supplied price fields", async () => {
    const user = await db.createUser();
    const p = await db.createProduct({ priceMinor: 700 });
    const { rows } = await callCreateOrder(user.id, [{ product_id: p.id, quantity: 1, price_minor: 1, unit_price_minor: 1 }]);
    assert.equal(rows[0].total_minor, 700);
  });

  test("duplicate lines for the same product are merged", async () => {
    const user = await db.createUser();
    const p = await db.createProduct({ priceMinor: 100, stock: 10 });
    const order = await db.createOrder(user.id, [
      { product_id: p.id, quantity: 2 },
      { product_id: p.id.toUpperCase(), quantity: 3 },
    ]);
    assert.equal(order.total_minor, 500);
    const { rows } = await db.pg.query<{ quantity: number }>(
      "select quantity from public.order_items where order_id = $1",
      [order.order_id],
    );
    assert.deepEqual(rows, [{ quantity: 5 }]);
    assert.equal(await db.onHand(p.id), 5);
  });

  test("allows exactly 100 units and 20 lines", async () => {
    const user = await db.createUser();
    const big = await db.createProduct({ priceMinor: 1, stock: 100 });
    await db.createOrder(user.id, [{ product_id: big.id, quantity: 100 }]);

    const products = await Promise.all(Array.from({ length: 20 }, () => db.createProduct({ priceMinor: 1 })));
    const order = await db.createOrder(user.id, products.map((p) => ({ product_id: p.id, quantity: 1 })));
    assert.equal(order.total_minor, 20);
  });
});

describe("create_order: rejections", () => {
  test("requires an authenticated user", async () => {
    await expectDbError(callCreateOrder(null, [{ product_id: crypto.randomUUID(), quantity: 1 }]), contractError("not_authenticated"));
  });

  test("insufficient_stock carries JSON detail and changes nothing", async () => {
    const user = await db.createUser();
    const p = await db.createProduct({ stock: 2 });
    const detail = await expectDbError(
      callCreateOrder(user.id, [{ product_id: p.id, quantity: 3 }]),
      contractError("insufficient_stock"),
    );
    assert.deepEqual(detail, { product_id: p.id, sku: p.sku, requested: 3, available: 2 });
    assert.equal(await db.onHand(p.id), 2);
    assert.equal(await db.count("select 1 from public.orders where user_id = $1", [user.id]), 0);
  });

  test("insufficient stock on a later line rolls back earlier lines", async () => {
    const user = await db.createUser();
    const ok = await db.createProduct({ stock: 5 });
    const short = await db.createProduct({ stock: 0 });
    await expectDbError(
      callCreateOrder(user.id, [
        { product_id: ok.id, quantity: 1 },
        { product_id: short.id, quantity: 1 },
      ]),
      contractError("insufficient_stock"),
    );
    assert.equal(await db.onHand(ok.id), 5);
    assert.equal(await db.count("select 1 from public.stock_movements where product_id = $1", [ok.id]), 0);
  });

  test("inactive product is unavailable", async () => {
    const user = await db.createUser();
    const p = await db.createProduct({ active: false });
    const detail = await expectDbError(
      callCreateOrder(user.id, [{ product_id: p.id, quantity: 1 }]),
      contractError("product_unavailable"),
    );
    assert.deepEqual(detail, { product_id: p.id });
  });

  test("unknown product is unavailable", async () => {
    const user = await db.createUser();
    await expectDbError(
      callCreateOrder(user.id, [{ product_id: crypto.randomUUID(), quantity: 1 }]),
      contractError("product_unavailable"),
    );
  });

  test("mixed currencies are rejected", async () => {
    const user = await db.createUser();
    const gbp = await db.createProduct();
    const usd = await db.createProduct({ currency: "usd" });
    await expectDbError(
      callCreateOrder(user.id, [
        { product_id: gbp.id, quantity: 1 },
        { product_id: usd.id, quantity: 1 },
      ]),
      contractError("mixed_currency"),
    );
  });

  const validId = "00000000-0000-4000-8000-000000000000";
  const invalidPayloads: Array<[string, unknown]> = [
    ["non-array", { product_id: validId, quantity: 1 }],
    ["null", null],
    ["empty array", []],
    ["more than 20 lines", Array.from({ length: 21 }, () => ({ product_id: crypto.randomUUID(), quantity: 1 }))],
    ["bad uuid", [{ product_id: "not-a-uuid", quantity: 1 }]],
    ["missing product_id", [{ quantity: 1 }]],
    ["quantity 0", [{ product_id: validId, quantity: 0 }]],
    ["quantity 101", [{ product_id: validId, quantity: 101 }]],
    ["negative quantity", [{ product_id: validId, quantity: -1 }]],
    ["fractional quantity", [{ product_id: validId, quantity: 1.5 }]],
    ["string quantity", [{ product_id: validId, quantity: "1" }]],
    ["non-object line", [validId]],
    ["merged duplicates exceeding 100", [
      { product_id: validId, quantity: 60 },
      { product_id: validId, quantity: 60 },
    ]],
  ];

  for (const [name, payload] of invalidPayloads) {
    test(`invalid_items: ${name}`, async () => {
      const user = await db.createUser();
      await expectDbError(callCreateOrder(user.id, payload), contractError("invalid_items"));
    });
  }

  test("caps a customer at 3 pending orders", async () => {
    const user = await db.createUser();
    const p = await db.createProduct({ stock: 10 });
    for (let i = 0; i < 3; i += 1) {
      await db.createOrder(user.id, [{ product_id: p.id, quantity: 1 }]);
    }
    await expectDbError(
      callCreateOrder(user.id, [{ product_id: p.id, quantity: 1 }]),
      contractError("too_many_pending_orders"),
    );
    assert.equal(await db.onHand(p.id), 7);

    const other = await db.createUser();
    await db.createOrder(other.id, [{ product_id: p.id, quantity: 1 }]);
  });

  test("cancelled orders do not count towards the pending cap", async () => {
    const user = await db.createUser();
    const p = await db.createProduct({ stock: 10 });
    const orders: CreatedOrder[] = [];
    for (let i = 0; i < 3; i += 1) {
      orders.push(await db.createOrder(user.id, [{ product_id: p.id, quantity: 1 }]));
    }
    await db.asService((tx) => tx.query("select public.cancel_order_system($1, 'expired')", [orders[0].order_id]));
    await db.createOrder(user.id, [{ product_id: p.id, quantity: 1 }]);
  });
});
