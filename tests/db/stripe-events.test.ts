import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { contractError, expectDbError, TestDatabase, type CreatedProduct } from "./harness";

let db: TestDatabase;
let product: CreatedProduct;
let eventSeq = 0;

before(async () => {
  db = await TestDatabase.create();
  product = await db.createProduct({ stock: 1000, priceMinor: 1500 });
});

after(async () => {
  await db.close();
});

function eventId(): string {
  eventSeq += 1;
  return `evt_test_${eventSeq}`;
}

async function pendingOrder(quantity = 2): Promise<{ orderId: string; total: number }> {
  const user = await db.createUser();
  const order = await db.createOrder(user.id, [{ product_id: product.id, quantity }]);
  return { orderId: order.order_id, total: order.total_minor };
}

function markPaid(orderId: string, total: number, id = eventId()) {
  return db.applyStripeEvent({
    id,
    type: "checkout.session.completed",
    orderId,
    action: "mark_paid",
    paymentIntentId: `pi_${id}`,
    amountMinor: total,
    currency: "gbp",
  });
}

async function storedOutcome(id: string): Promise<string> {
  const { rows } = await db.pg.query<{ outcome: string }>("select outcome from public.stripe_events where id = $1", [id]);
  return rows[0].outcome;
}

test("mark_paid applies, stores the payment intent and writes history", async () => {
  const { orderId, total } = await pendingOrder();
  const id = eventId();
  assert.equal(await markPaid(orderId, total, id), "applied");

  const { rows } = await db.pg.query("select status, stripe_payment_intent_id from public.orders where id = $1", [orderId]);
  assert.deepEqual(rows[0], { status: "paid", stripe_payment_intent_id: `pi_${id}` });
  const history = await db.pg.query(
    "select from_status, to_status, source from public.order_status_history where order_id = $1 order by id desc limit 1",
    [orderId],
  );
  assert.deepEqual(history.rows[0], { from_status: "pending_payment", to_status: "paid", source: "stripe_webhook" });
  assert.equal(await storedOutcome(id), "applied");
});

test("replaying the same event id is a duplicate with no side effects", async () => {
  const { orderId, total } = await pendingOrder();
  const id = eventId();
  await markPaid(orderId, total, id);
  const historyBefore = await db.count("select 1 from public.order_status_history where order_id = $1", [orderId]);

  assert.equal(await markPaid(orderId, total, id), "duplicate");
  assert.equal(await db.count("select 1 from public.order_status_history where order_id = $1", [orderId]), historyBefore);
  assert.equal(await db.count("select 1 from public.stripe_events where id = $1", [id]), 1);
  assert.equal(await storedOutcome(id), "applied");
});

test("is_stripe_event_processed reflects claimed event ids", async () => {
  const { orderId, total } = await pendingOrder();
  const id = eventId();
  const processed = () =>
    db.asService(async (tx) => {
      const { rows } = await tx.query<{ v: boolean }>("select public.is_stripe_event_processed($1) as v", [id]);
      return rows[0].v;
    });
  assert.equal(await processed(), false);
  await markPaid(orderId, total, id);
  assert.equal(await processed(), true);
});

test("a different event with the same effect is a noop", async () => {
  const { orderId, total } = await pendingOrder();
  await markPaid(orderId, total);
  const second = eventId();
  assert.equal(await markPaid(orderId, total, second), "noop");
  assert.equal(await storedOutcome(second), "noop");
  assert.equal(
    await db.count("select 1 from public.order_status_history where order_id = $1 and to_status = 'paid'", [orderId]),
    1,
  );
});

test("amount mismatch is a conflict and cancels the pending order, releasing stock", async () => {
  const before = await db.onHand(product.id);
  const { orderId, total } = await pendingOrder();
  const id = eventId();
  assert.equal(await markPaid(orderId, total - 1, id), "conflict");
  assert.equal(await db.orderStatus(orderId), "cancelled");
  assert.equal(await db.onHand(product.id), before);
  assert.equal(await storedOutcome(id), "conflict");
  const { rows } = await db.pg.query("select stripe_payment_intent_id from public.orders where id = $1", [orderId]);
  assert.deepEqual(rows[0], { stripe_payment_intent_id: null });
});

test("currency mismatch is a conflict", async () => {
  const { orderId, total } = await pendingOrder();
  const outcome = await db.applyStripeEvent({
    id: eventId(),
    orderId,
    action: "mark_paid",
    amountMinor: total,
    currency: "usd",
  });
  assert.equal(outcome, "conflict");
  assert.equal(await db.orderStatus(orderId), "cancelled");
});

test("amount mismatch on a paid order is a conflict and leaves it paid", async () => {
  const { orderId, total } = await pendingOrder();
  await markPaid(orderId, total);
  assert.equal(await markPaid(orderId, total + 1), "conflict");
  assert.equal(await db.orderStatus(orderId), "paid");
});

test("mark_paid on a cancelled order is a conflict and does not resurrect it", async () => {
  const { orderId, total } = await pendingOrder(5);
  await db.asService((tx) => tx.query("select public.cancel_order_system($1, 'expired')", [orderId]));
  const stock = await db.onHand(product.id);

  assert.equal(await markPaid(orderId, total), "conflict");
  assert.equal(await db.orderStatus(orderId), "cancelled");
  assert.equal(await db.onHand(product.id), stock);
});

test("cancel (checkout.session.expired) releases stock once", async () => {
  const before = await db.onHand(product.id);
  const { orderId } = await pendingOrder(3);
  const cancel = (id: string) =>
    db.applyStripeEvent({ id, type: "checkout.session.expired", orderId, action: "cancel" });

  assert.equal(await cancel(eventId()), "applied");
  assert.equal(await db.orderStatus(orderId), "cancelled");
  assert.equal(await db.onHand(product.id), before);

  assert.equal(await cancel(eventId()), "noop");
  assert.equal(await db.onHand(product.id), before);
  assert.equal(
    await db.count("select 1 from public.stock_movements where reference = $1 and reason = 'order_released'", [orderId]),
    1,
  );
});

test("cancel on a paid order is a conflict", async () => {
  const { orderId, total } = await pendingOrder();
  await markPaid(orderId, total);
  assert.equal(await db.applyStripeEvent({ id: eventId(), orderId, action: "cancel" }), "conflict");
  assert.equal(await db.orderStatus(orderId), "paid");
});

test("mark_refunded moves paid -> refunded and does not restock", async () => {
  const { orderId, total } = await pendingOrder();
  await markPaid(orderId, total);
  const stock = await db.onHand(product.id);

  assert.equal(
    await db.applyStripeEvent({ id: eventId(), type: "charge.refunded", orderId, action: "mark_refunded" }),
    "applied",
  );
  assert.equal(await db.orderStatus(orderId), "refunded");
  assert.equal(await db.onHand(product.id), stock);
});

test("mark_refunded on a pending order without a payment intent is a conflict", async () => {
  const { orderId } = await pendingOrder();
  assert.equal(await db.applyStripeEvent({ id: eventId(), orderId, action: "mark_refunded" }), "conflict");
  assert.equal(await db.orderStatus(orderId), "pending_payment");
});

test("refund processed before the paid event cancels the order; the late paid event cannot revive it", async () => {
  const before = await db.onHand(product.id);
  const { orderId, total } = await pendingOrder();
  const paidId = eventId();
  const refundOutcome = await db.applyStripeEvent({
    id: eventId(),
    type: "charge.refunded",
    orderId,
    action: "mark_refunded",
    paymentIntentId: `pi_${paidId}`,
  });
  assert.equal(refundOutcome, "applied");
  assert.equal(await db.orderStatus(orderId), "cancelled");
  assert.equal(await db.onHand(product.id), before);
  const { rows } = await db.pg.query("select stripe_payment_intent_id from public.orders where id = $1", [orderId]);
  assert.deepEqual(rows[0], { stripe_payment_intent_id: `pi_${paidId}` });

  assert.equal(await markPaid(orderId, total, paidId), "conflict");
  assert.equal(await db.orderStatus(orderId), "cancelled");
});

test("mark_refunded on a cancelled order is a noop", async () => {
  const { orderId, total } = await pendingOrder();
  await markPaid(orderId, total - 1);
  const id = eventId();
  assert.equal(
    await db.applyStripeEvent({ id, type: "charge.refunded", orderId, action: "mark_refunded", paymentIntentId: "pi_x" }),
    "noop",
  );
  assert.equal(await storedOutcome(id), "noop");
  assert.equal(await db.orderStatus(orderId), "cancelled");
});

test("action 'none' is recorded as ignored", async () => {
  const { orderId } = await pendingOrder();
  const id = eventId();
  assert.equal(await db.applyStripeEvent({ id, type: "customer.created", orderId, action: "none" }), "ignored");
  assert.equal(await storedOutcome(id), "ignored");
  assert.equal(await db.orderStatus(orderId), "pending_payment");
});

test("unknown order is ignored and recorded without an order reference", async () => {
  const id = eventId();
  assert.equal(
    await db.applyStripeEvent({ id, orderId: crypto.randomUUID(), action: "mark_paid", amountMinor: 1, currency: "gbp" }),
    "ignored",
  );
  const { rows } = await db.pg.query("select order_id, outcome from public.stripe_events where id = $1", [id]);
  assert.deepEqual(rows[0], { order_id: null, outcome: "ignored" });
});

test("unknown actions are rejected and nothing is recorded", async () => {
  const id = eventId();
  await expectDbError(
    db.applyStripeEvent({ id, orderId: null, action: "mark_fulfilled" }),
    contractError("invalid_event_action"),
  );
  assert.equal(await db.count("select 1 from public.stripe_events where id = $1", [id]), 0);
});
