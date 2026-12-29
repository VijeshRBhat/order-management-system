import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { contractError, expectDbError, TestDatabase, type CreatedProduct, type CreatedUser } from "./harness";

let db: TestDatabase;
let admin: CreatedUser;
let customer: CreatedUser;
let product: CreatedProduct;

before(async () => {
  db = await TestDatabase.create();
  admin = await db.createUser("admin");
  customer = await db.createUser();
  product = await db.createProduct({ stock: 1000, priceMinor: 2500 });
});

after(async () => {
  await db.close();
});

async function newPendingOrder(quantity = 2): Promise<string> {
  const user = await db.createUser();
  return (await db.createOrder(user.id, [{ product_id: product.id, quantity }])).order_id;
}

async function newPaidOrder(): Promise<string> {
  const orderId = await newPendingOrder();
  const outcome = await db.applyStripeEvent({
    id: `evt_paid_${orderId}`,
    orderId,
    action: "mark_paid",
    amountMinor: 5000,
    currency: "gbp",
  });
  assert.equal(outcome, "applied");
  return orderId;
}

function adminSetStatus(orderId: string, to: string) {
  return db.asCustomer(admin.id, async (tx) => {
    const { rows } = await tx.query<{ outcome: string }>(
      "select public.admin_update_order_status($1, $2::public.order_status, 'by test') as outcome",
      [orderId, to],
    );
    return rows[0].outcome;
  });
}

describe("admin_update_order_status", () => {
  test("admin can fulfil a paid order; history records the admin", async () => {
    const orderId = await newPaidOrder();
    assert.equal(await adminSetStatus(orderId, "fulfilled"), "applied");
    assert.equal(await db.orderStatus(orderId), "fulfilled");
    const { rows } = await db.pg.query(
      `select from_status, to_status, source, actor_id, note from public.order_status_history
       where order_id = $1 order by id desc limit 1`,
      [orderId],
    );
    assert.deepEqual(rows[0], {
      from_status: "paid",
      to_status: "fulfilled",
      source: "admin",
      actor_id: admin.id,
      note: "by test",
    });
  });

  test("admin can cancel a pending order", async () => {
    const orderId = await newPendingOrder();
    assert.equal(await adminSetStatus(orderId, "cancelled"), "applied");
    assert.equal(await db.orderStatus(orderId), "cancelled");
  });

  for (const target of ["paid", "refunded", "pending_payment"]) {
    test(`admin cannot set ${target} (transition_not_permitted)`, async () => {
      const orderId = await newPendingOrder();
      const detail = await expectDbError(adminSetStatus(orderId, target), contractError("transition_not_permitted"));
      assert.deepEqual(detail, { to: target });
      assert.equal(await db.orderStatus(orderId), "pending_payment");
    });
  }

  test("admin cannot fulfil a pending order (invalid_transition)", async () => {
    const orderId = await newPendingOrder();
    const detail = await expectDbError(adminSetStatus(orderId, "fulfilled"), contractError("invalid_transition"));
    assert.deepEqual(detail, { from: "pending_payment", to: "fulfilled" });
  });

  test("admin cannot cancel a paid order (must refund instead)", async () => {
    const orderId = await newPaidOrder();
    await expectDbError(adminSetStatus(orderId, "cancelled"), contractError("invalid_transition"));
    assert.equal(await db.orderStatus(orderId), "paid");
  });

  test("admin cannot fulfil a paid order once a refund has been requested", async () => {
    const orderId = await newPaidOrder();
    await db.asCustomer(admin.id, (tx) =>
      tx.query("select public.admin_record_refund_request($1, 're_test')", [orderId]),
    );
    const detail = await expectDbError(adminSetStatus(orderId, "fulfilled"), contractError("invalid_transition"));
    assert.deepEqual(detail, { from: "paid", to: "fulfilled", reason: "refund_requested" });
    assert.equal(await db.orderStatus(orderId), "paid");
  });

  test("terminal states cannot be left", async () => {
    const cancelled = await newPendingOrder();
    await adminSetStatus(cancelled, "cancelled");
    await expectDbError(adminSetStatus(cancelled, "fulfilled"), contractError("invalid_transition"));

    const fulfilled = await newPaidOrder();
    await adminSetStatus(fulfilled, "fulfilled");
    await expectDbError(adminSetStatus(fulfilled, "cancelled"), contractError("invalid_transition"));
  });

  test("unknown order -> order_not_found", async () => {
    await expectDbError(adminSetStatus(crypto.randomUUID(), "cancelled"), contractError("order_not_found"));
  });

  test("customer cannot change status even of their own order", async () => {
    const order = await db.createOrder(customer.id, [{ product_id: product.id, quantity: 1 }]);
    await expectDbError(
      db.asCustomer(customer.id, (tx) =>
        tx.query("select public.admin_update_order_status($1, 'cancelled')", [order.order_id]),
      ),
      contractError("not_authorized"),
    );
  });
});

describe("cancellation releases stock exactly once", () => {
  test("admin cancel restores stock and writes order_released movements; repeat is a noop", async () => {
    const before = await db.onHand(product.id);
    const orderId = await newPendingOrder(3);
    assert.equal(await db.onHand(product.id), before - 3);

    assert.equal(await adminSetStatus(orderId, "cancelled"), "applied");
    assert.equal(await db.onHand(product.id), before);

    assert.equal(await adminSetStatus(orderId, "cancelled"), "noop");
    assert.equal(await db.onHand(product.id), before);

    const { rows } = await db.pg.query(
      "select delta, reason, actor_id from public.stock_movements where reference = $1 order by id",
      [orderId],
    );
    assert.equal(rows.length, 2);
    assert.deepEqual(rows[1], { delta: 3, reason: "order_released", actor_id: admin.id });
    assert.equal(await db.count("select 1 from public.order_status_history where order_id = $1", [orderId]), 2);
  });

  test("system cancel (cron) releases stock once; repeat is a noop", async () => {
    const before = await db.onHand(product.id);
    const orderId = await newPendingOrder(4);
    const cancel = () =>
      db.asService(async (tx) => {
        const { rows } = await tx.query<{ outcome: string }>(
          "select public.cancel_order_system($1, 'reservation expired') as outcome",
          [orderId],
        );
        return rows[0].outcome;
      });
    assert.equal(await cancel(), "applied");
    assert.equal(await cancel(), "noop");
    assert.equal(await db.onHand(product.id), before);
    const history = await db.pg.query(
      "select source, actor_id from public.order_status_history where order_id = $1 and to_status = 'cancelled'",
      [orderId],
    );
    assert.deepEqual(history.rows, [{ source: "system", actor_id: null }]);
  });

  test("system cancel records a refunded payment intent on the order", async () => {
    const orderId = await newPendingOrder();
    await db.asService((tx) =>
      tx.query("select public.cancel_order_system($1, 'payment refunded', 'pi_refunded_1')", [orderId]),
    );
    const { rows } = await db.pg.query("select status, stripe_payment_intent_id from public.orders where id = $1", [orderId]);
    assert.deepEqual(rows[0], { status: "cancelled", stripe_payment_intent_id: "pi_refunded_1" });
  });

  test("cancel_order_system cannot cancel a paid order", async () => {
    const orderId = await newPaidOrder();
    await expectDbError(
      db.asService((tx) => tx.query("select public.cancel_order_system($1, 'x')", [orderId])),
      contractError("invalid_transition"),
    );
  });
});

describe("refund request", () => {
  function requestRefund(orderId: string) {
    return db.asCustomer(admin.id, async (tx) => {
      const { rows } = await tx.query<{ outcome: string }>(
        "select public.admin_request_refund($1) as outcome",
        [orderId],
      );
      return rows[0].outcome;
    });
  }

  test("request marks a paid order before Stripe is called and blocks fulfilment", async () => {
    const orderId = await newPaidOrder();
    assert.equal(await requestRefund(orderId), "requested");
    assert.equal(await requestRefund(orderId), "requested");
    const { rows } = await db.pg.query(
      "select status, stripe_refund_id, refund_requested_at is not null as requested from public.orders where id = $1",
      [orderId],
    );
    assert.deepEqual(rows[0], { status: "paid", stripe_refund_id: null, requested: true });
    const detail = await expectDbError(adminSetStatus(orderId, "fulfilled"), contractError("invalid_transition"));
    assert.deepEqual(detail, { from: "paid", to: "fulfilled", reason: "refund_requested" });
  });

  test("request on an already refunded order reports already_refunded", async () => {
    const orderId = await newPaidOrder();
    await db.applyStripeEvent({ id: `evt_refund_${orderId}`, orderId, action: "mark_refunded" });
    assert.equal(await requestRefund(orderId), "already_refunded");
  });

  test("request rejects unpaid and fulfilled orders", async () => {
    await expectDbError(requestRefund(await newPendingOrder()), contractError("invalid_transition"));
    const fulfilled = await newPaidOrder();
    await adminSetStatus(fulfilled, "fulfilled");
    await expectDbError(requestRefund(fulfilled), contractError("invalid_transition"));
  });

  test("recording succeeds when the webhook already moved the order to refunded", async () => {
    const orderId = await newPaidOrder();
    await requestRefund(orderId);
    await db.applyStripeEvent({ id: `evt_refund_${orderId}`, orderId, action: "mark_refunded" });
    await db.asCustomer(admin.id, (tx) => tx.query("select public.admin_record_refund_request($1, 're_late')", [orderId]));
    const { rows } = await db.pg.query("select status, stripe_refund_id from public.orders where id = $1", [orderId]);
    assert.deepEqual(rows[0], { status: "refunded", stripe_refund_id: "re_late" });
  });

  test("records the refund id on a paid order without changing status", async () => {
    const orderId = await newPaidOrder();
    await db.asCustomer(admin.id, (tx) => tx.query("select public.admin_record_refund_request($1, 're_123')", [orderId]));
    const { rows } = await db.pg.query("select status, stripe_refund_id from public.orders where id = $1", [orderId]);
    assert.deepEqual(rows[0], { status: "paid", stripe_refund_id: "re_123" });
  });

  test("rejects refunds for unpaid orders", async () => {
    const orderId = await newPendingOrder();
    await expectDbError(
      db.asCustomer(admin.id, (tx) => tx.query("select public.admin_record_refund_request($1, 're_x')", [orderId])),
      contractError("invalid_transition"),
    );
  });
});

describe("defer_expiry_check", () => {
  test("stamps pending orders only", async () => {
    const pending = await newPendingOrder();
    const paid = await newPaidOrder();
    await db.asService((tx) => tx.query("select public.defer_expiry_check($1::uuid[])", [[pending, paid]]));
    const { rows } = await db.pg.query<{ id: string; checked: boolean }>(
      "select id, expiry_checked_at is not null as checked from public.orders where id = any ($1::uuid[])",
      [[pending, paid]],
    );
    const checked = Object.fromEntries(rows.map((r) => [r.id, r.checked]));
    assert.deepEqual(checked, { [pending]: true, [paid]: false });
  });
});
