import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import {
  contractError,
  expectDbError,
  PERMISSION_DENIED,
  TestDatabase,
  type CreatedProduct,
  type CreatedUser,
} from "./harness";

let db: TestDatabase;
let alice: CreatedUser;
let bob: CreatedUser;
let admin: CreatedUser;
let active: CreatedProduct;
let inactive: CreatedProduct;
let aliceOrderId: string;
let bobOrderId: string;

before(async () => {
  db = await TestDatabase.create();
  [alice, bob, admin] = await Promise.all([db.createUser(), db.createUser(), db.createUser("admin")]);
  active = await db.createProduct({ stock: 50 });
  inactive = await db.createProduct({ active: false });
  aliceOrderId = (await db.createOrder(alice.id, [{ product_id: active.id, quantity: 1 }])).order_id;
  bobOrderId = (await db.createOrder(bob.id, [{ product_id: active.id, quantity: 2 }])).order_id;
});

after(async () => {
  await db.close();
});

describe("anonymous visitors", () => {
  test("see only active products", async () => {
    const ids = await db.asAnon(async (tx) =>
      (await tx.query<{ id: string }>("select id from public.products")).rows.map((r) => r.id),
    );
    assert.ok(ids.includes(active.id));
    assert.ok(!ids.includes(inactive.id));
  });

  for (const table of ["inventory", "orders", "order_items", "profiles", "stock_movements", "stripe_events"]) {
    test(`cannot select ${table}`, async () => {
      await expectDbError(
        db.asAnon((tx) => tx.query(`select * from public.${table}`)),
        PERMISSION_DENIED,
      );
    });
  }

  test("cannot call create_order", async () => {
    await expectDbError(
      db.asAnon((tx) => tx.query("select * from public.create_order('[]'::jsonb)")),
      PERMISSION_DENIED,
    );
  });
});

describe("customers", () => {
  test("see only their own orders, items and history", async () => {
    await db.asCustomer(alice.id, async (tx) => {
      const orders = (await tx.query<{ id: string }>("select id from public.orders")).rows;
      assert.deepEqual(orders.map((o) => o.id), [aliceOrderId]);

      const items = (await tx.query<{ order_id: string }>("select order_id from public.order_items")).rows;
      assert.ok(items.length > 0);
      assert.ok(items.every((i) => i.order_id === aliceOrderId));

      const history = (await tx.query<{ order_id: string }>("select order_id from public.order_status_history"))
        .rows;
      assert.ok(history.length > 0);
      assert.ok(history.every((h) => h.order_id === aliceOrderId));

      const other = await tx.query("select 1 from public.orders where id = $1", [bobOrderId]);
      assert.equal(other.rows.length, 0);
    });
  });

  test("see only their own profile", async () => {
    const ids = await db.asCustomer(alice.id, async (tx) =>
      (await tx.query<{ id: string }>("select id from public.profiles")).rows.map((r) => r.id),
    );
    assert.deepEqual(ids, [alice.id]);
  });

  test("cannot read inventory, stock movements or stripe events (rows hidden)", async () => {
    await db.asCustomer(alice.id, async (tx) => {
      for (const table of ["inventory", "stock_movements", "stripe_events"]) {
        const { rows } = await tx.query(`select * from public.${table}`);
        assert.equal(rows.length, 0, `${table} should be empty for a customer`);
      }
    });
  });

  test("cannot see inactive products", async () => {
    const { rows } = await db.asCustomer(alice.id, (tx) =>
      tx.query("select 1 from public.products where id = $1", [inactive.id]),
    );
    assert.equal(rows.length, 0);
  });

  test("can update own display_name", async () => {
    await db.asCustomer(alice.id, (tx) =>
      tx.query("update public.profiles set display_name = 'Alice' where id = $1", [alice.id]),
    );
    const { rows } = await db.pg.query<{ display_name: string }>(
      "select display_name from public.profiles where id = $1",
      [alice.id],
    );
    assert.equal(rows[0].display_name, "Alice");
  });

  test("cannot change another user's display_name", async () => {
    const { affectedRows } = await db.asCustomer(alice.id, (tx) =>
      tx.query("update public.profiles set display_name = 'hacked' where id = $1", [bob.id]),
    );
    assert.equal(affectedRows, 0);
  });

  test("cannot escalate own role (column privilege)", async () => {
    await expectDbError(
      db.asCustomer(alice.id, (tx) =>
        tx.query("update public.profiles set role = 'admin' where id = $1", [alice.id]),
      ),
      PERMISSION_DENIED,
    );
    const { rows } = await db.pg.query<{ role: string }>("select role from public.profiles where id = $1", [
      alice.id,
    ]);
    assert.equal(rows[0].role, "customer");
  });

  test("signup metadata cannot grant a role", async () => {
    const { rows } = await db.pg.query<{ id: string }>(
      `with u as (
         insert into auth.users (id, email, raw_user_meta_data)
         values (gen_random_uuid(), 'meta@example.test', '{"role":"admin","display_name":"Meta"}')
         returning id
       ) select id from u`,
    );
    const profile = await db.pg.query<{ role: string; display_name: string }>(
      "select role, display_name from public.profiles where id = $1",
      [rows[0].id],
    );
    assert.equal(profile.rows[0].role, "customer");
    assert.equal(profile.rows[0].display_name, "Meta");
  });

  const forbiddenWrites: Array<[string, (ids: { order: string; product: string; user: string }) => string]> = [
    [
      "insert orders",
      ({ user }) =>
        `insert into public.orders (user_id, customer_email, currency, total_minor, reservation_expires_at)
         values ('${user}', 'x@example.test', 'gbp', 1, now())`,
    ],
    ["update orders", ({ order }) => `update public.orders set status = 'paid' where id = '${order}'`],
    ["delete orders", ({ order }) => `delete from public.orders where id = '${order}'`],
    ["update order_items", ({ order }) => `update public.order_items set unit_price_minor = 1 where order_id = '${order}'`],
    ["update inventory", ({ product }) => `update public.inventory set on_hand = 9999 where product_id = '${product}'`],
    ["insert inventory", ({ product }) => `insert into public.inventory (product_id, on_hand) values ('${product}', 1)`],
    [
      "insert stock_movements",
      ({ product }) =>
        `insert into public.stock_movements (product_id, delta, on_hand_after, reason)
         values ('${product}', 1, 1, 'admin_adjustment')`,
    ],
    [
      "insert stripe_events",
      () => `insert into public.stripe_events (id, type, outcome) values ('evt_forged', 'x', 'applied')`,
    ],
    [
      "insert order_status_history",
      ({ order }) =>
        `insert into public.order_status_history (order_id, to_status, source) values ('${order}', 'paid', 'admin')`,
    ],
    [
      "insert products",
      () => `insert into public.products (sku, name, price_minor) values ('FORGED-1', 'Forged', 1)`,
    ],
  ];

  for (const [name, sql] of forbiddenWrites) {
    test(`cannot ${name} directly`, async () => {
      await expectDbError(
        db.asCustomer(alice.id, (tx) => tx.query(sql({ order: aliceOrderId, product: active.id, user: alice.id }))),
        PERMISSION_DENIED,
      );
    });
  }

  test("cannot update products (RLS filters every row)", async () => {
    const { affectedRows } = await db.asCustomer(alice.id, (tx) =>
      tx.query("update public.products set price_minor = 1 where id = $1", [active.id]),
    );
    assert.equal(affectedRows, 0);
  });

  const adminRpcs: Array<[string, string, unknown[]]> = [
    ["admin_create_product", "select public.admin_create_product('X-1', 'X', '', 100, 1)", []],
    ["admin_adjust_stock", "select public.admin_adjust_stock($1, 5, 'restock')", ["product"]],
    ["admin_update_order_status", "select public.admin_update_order_status($1, 'cancelled')", ["order"]],
    ["admin_request_refund", "select public.admin_request_refund($1)", ["order"]],
    ["admin_record_refund_request", "select public.admin_record_refund_request($1, 're_1')", ["order"]],
  ];

  for (const [name, sql, params] of adminRpcs) {
    test(`cannot call ${name} (not_authorized)`, async () => {
      const values = params.map((p) => (p === "product" ? active.id : aliceOrderId));
      await expectDbError(
        db.asCustomer(alice.id, (tx) => tx.query(sql, values)),
        contractError("not_authorized"),
      );
    });
  }
});

describe("service-only functions", () => {
  const calls: Array<[string, string]> = [
    ["apply_stripe_event", "select public.apply_stripe_event('evt_x', 't', null, 'none')"],
    ["cancel_order_system", "select public.cancel_order_system(gen_random_uuid(), 'x')"],
    ["defer_expiry_check", "select public.defer_expiry_check(array[gen_random_uuid()])"],
    ["attach_checkout_session", "select public.attach_checkout_session(gen_random_uuid(), 'cs_x')"],
    ["is_stripe_event_processed", "select public.is_stripe_event_processed('evt_x')"],
  ];

  for (const [name, sql] of calls) {
    test(`${name}: anon denied`, async () => {
      await expectDbError(db.asAnon((tx) => tx.query(sql)), PERMISSION_DENIED);
    });

    test(`${name}: customer denied`, async () => {
      await expectDbError(db.asCustomer(alice.id, (tx) => tx.query(sql)), PERMISSION_DENIED);
    });
  }

  test("internal helpers are not executable by API roles", async () => {
    for (const sql of [
      "select public._transition_order(gen_random_uuid(), 'paid', 'admin', null, null)",
      "select public._release_order_stock(gen_random_uuid(), null)",
      "select public.order_transition_allowed('paid', 'refunded')",
    ]) {
      await expectDbError(db.asCustomer(admin.id, (tx) => tx.query(sql)), PERMISSION_DENIED);
    }
  });

  test("service_role can attach a checkout session once", async () => {
    await db.asService((tx) =>
      tx.query("select public.attach_checkout_session($1, 'cs_test_1')", [aliceOrderId]),
    );
    await expectDbError(
      db.asService((tx) => tx.query("select public.attach_checkout_session($1, 'cs_test_2')", [aliceOrderId])),
      contractError("order_not_attachable"),
    );
  });
});

describe("admins", () => {
  test("read all orders, inventory and movements", async () => {
    await db.asCustomer(admin.id, async (tx) => {
      const orders = (await tx.query<{ id: string }>("select id from public.orders")).rows.map((r) => r.id);
      assert.ok(orders.includes(aliceOrderId) && orders.includes(bobOrderId));
      assert.ok((await tx.query("select * from public.inventory")).rows.length >= 2);
      assert.ok((await tx.query("select * from public.stock_movements")).rows.length >= 2);
      assert.ok((await tx.query("select * from public.profiles")).rows.length >= 3);
      const products = (await tx.query<{ id: string }>("select id from public.products")).rows.map((r) => r.id);
      assert.ok(products.includes(inactive.id));
    });
  });

  test("can update product fields", async () => {
    const { affectedRows } = await db.asCustomer(admin.id, (tx) =>
      tx.query("update public.products set name = 'Renamed', price_minor = 1234 where id = $1", [inactive.id]),
    );
    assert.equal(affectedRows, 1);
  });

  test("cannot write orders or inventory directly", async () => {
    await expectDbError(
      db.asCustomer(admin.id, (tx) => tx.query("update public.orders set status = 'paid' where id = $1", [bobOrderId])),
      PERMISSION_DENIED,
    );
    await expectDbError(
      db.asCustomer(admin.id, (tx) =>
        tx.query("update public.inventory set on_hand = 1 where product_id = $1", [active.id]),
      ),
      PERMISSION_DENIED,
    );
  });

  test("can create products and adjust stock via RPCs, with movements logged", async () => {
    const id = await db.asCustomer(admin.id, async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        "select public.admin_create_product('new-sku-1', 'New', 'Desc', 999, 5) as id",
      );
      const onHand = await tx.query<{ v: number }>(
        "select public.admin_adjust_stock($1, -2, 'damaged') as v",
        [rows[0].id],
      );
      assert.equal(onHand.rows[0].v, 3);
      return rows[0].id;
    });
    const movements = await db.pg.query<{ reason: string; delta: number; on_hand_after: number }>(
      "select reason, delta, on_hand_after from public.stock_movements where product_id = $1 order by id",
      [id],
    );
    assert.deepEqual(movements.rows, [
      { reason: "initial_stock", delta: 5, on_hand_after: 5 },
      { reason: "admin_adjustment", delta: -2, on_hand_after: 3 },
    ]);
    const sku = await db.pg.query<{ sku: string }>("select sku from public.products where id = $1", [id]);
    assert.equal(sku.rows[0].sku, "NEW-SKU-1");
  });

  test("cannot adjust stock below zero", async () => {
    const product = await db.createProduct({ stock: 1 });
    const detail = await expectDbError(
      db.asCustomer(admin.id, (tx) => tx.query("select public.admin_adjust_stock($1, -2, 'oops')", [product.id])),
      contractError("insufficient_stock"),
    );
    assert.equal(detail?.available, 1);
  });

  test("rejects blank adjustment notes", async () => {
    await expectDbError(
      db.asCustomer(admin.id, (tx) => tx.query("select public.admin_adjust_stock($1, 1, '  ')", [active.id])),
      contractError("invalid_adjustment"),
    );
  });
});

describe("storage: product-images bucket", () => {
  test("bucket exists and is public", async () => {
    const { rows } = await db.pg.query<{ public: boolean }>(
      "select public from storage.buckets where id = 'product-images'",
    );
    assert.equal(rows[0]?.public, true);
  });

  test("admin can upload, customer and anon cannot", async () => {
    const insert = "insert into storage.objects (bucket_id, name) values ('product-images', $1)";
    await db.asCustomer(admin.id, (tx) => tx.query(insert, ["admin.png"]));
    await expectDbError(db.asCustomer(alice.id, (tx) => tx.query(insert, ["alice.png"])), {
      message: /row-level security/,
      code: "42501",
    });
    await expectDbError(db.asAnon((tx) => tx.query(insert, ["anon.png"])), {
      message: /row-level security/,
      code: "42501",
    });
  });
});
