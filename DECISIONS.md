# Technical decisions

## Stock reservation and concurrency

Reservation is an **immediate decrement** of `inventory.on_hand` inside one database function,
`create_order()`. Every reservation or release is logged as a row in `stock_movements`.

`create_order` (`SECURITY DEFINER`, one transaction):

1. Validates the payload (≤ 20 lines, UUID ids, quantities 1–100) and merges duplicate lines.
2. Takes a per-user advisory lock and caps unpaid orders at 3, so one account cannot hoard stock.
3. Runs `SELECT … FOR UPDATE` on each inventory row, **in `product_id` order** so that overlapping
   carts cannot deadlock. While the lock is held it checks that the product is active and that
   `on_hand >= quantity`, and prices the line from `products.price_minor`.
4. Inserts the order and its `order_items`, copying name, SKU and unit price at order time. It then
   decrements stock and writes one `order_reserved` movement per line.

When two buyers race for the last unit, the second blocks on the row lock. Once the first commits,
READ COMMITTED re-reads the row for the second buyer, who then sees `on_hand = 0` and gets
`insufficient_stock` back, with a JSON detail of how many are left. `CHECK (on_hand >= 0)` is a
backstop. The client sends only ids and quantities; no client-submitted price or total is ever read.

**Release.** Only `_transition_order(…, 'cancelled')` returns stock. It locks the order row, so a
concurrent second cancellation is a no-op and stock is never released twice. Triggers:

- `checkout.session.expired`. The session lives 31 minutes, Stripe's minimum; the database holds
  the reservation for 35.
- `payment_intent.payment_failed`. A declined card does not end a Checkout session, because the
  customer can retry. The handler therefore expires the session first. If Stripe reports it
  already complete because the retry succeeded, the order is left alone.
- A failed Stripe session creation, a customer or admin cancel, or the daily safety-net cron. Each
  expires the Stripe session first, so nobody can pay for an order whose stock was released.

## Webhook idempotency

1. **Event-id ledger.** `apply_stripe_event()` inserts the event id into `stripe_events` with
   `ON CONFLICT DO NOTHING`. It does this **in the same transaction** as the order transition.
   - A replayed event returns `duplicate`; simultaneous copies serialise on the primary key.
   - If processing fails, the ledger insert rolls back too and the endpoint returns 500, so
     Stripe's retry starts clean.
   - `is_stripe_event_processed()` is checked before Stripe-side side effects, so a replay does
     not repeat them.
2. **State-machine idempotency.** `checkout.session.completed` and `payment_intent.succeeded` carry
   the same signal; moving an order to the status it already has is a `noop`.

`mark_paid` checks amount and currency against the order (Adaptive Pricing is disabled). A payment
that cannot be applied, such as a wrong amount or an already-cancelled order, is recorded as
`conflict`, logged and **refunded automatically**.

The webhook is the only path to `paid` and `refunded`. The success page only reads status, and the
admin RPC refuses both states.

**Refunds.** The admin flow first records `refund_requested_at` under the row lock, which blocks
fulfilment. It then calls `refunds.create` with a per-order idempotency key. `charge.refunded` then
marks the order `refunded`. If that event arrives before the paid event, the handler finds the order
through the PaymentIntent metadata and cancels it.

## RLS design

There are two layers:

- **GRANTs** decide which operations a role may attempt. The migration revokes Supabase's default
  `ALL` from `anon` and `authenticated`, then grants back the minimum, using column-level grants
  where it matters.
- **Policies** decide which rows those operations reach.

Multi-step writes have no client grants at all. They go through `SECURITY DEFINER` functions with
`search_path = ''`, which check the caller's role themselves. `EXECUTE` is revoked from `PUBLIC`
and granted per function, and the webhook and cron functions can be executed by `service_role`
only.

| Table | anon | customer | admin |
|---|---|---|---|
| products | active rows | active rows | all rows, update |
| inventory, stock_movements | — | — | read (writes via RPC) |
| orders, order_items, status history | — | own rows | all rows (writes via RPC) |
| profiles | — | own row; may update `display_name` only | all rows |
| stripe_events | — | — | read |

Customers cannot read `inventory`; `get_storefront_products()` is a narrow read model returning
active products with their available count.

**The tricky one: `profiles`.**

- The role lives in `profiles`, so the admin policies on `profiles` have to read `profiles`. An
  inline subquery there recurses into the same policy. `is_admin()` is therefore a
  `SECURITY DEFINER` function, which reads the table as its owner without hitting RLS.
- Customers need `UPDATE` on their own row, and a row policy cannot stop them from writing
  `role = 'admin'`. A **column grant** does: `GRANT UPDATE (display_name)`.
- The sign-up trigger always inserts `customer` and never trusts user metadata.

Admin access is checked three times: `requireAdminPage()` on every admin page, `requireAdmin()` in
every admin server action, and `is_admin()` inside every RPC. Middleware only does an early
redirect.

## What I'd do differently with more time

- **Concurrency tests in CI.** PGlite has one connection, so `test:db` is sequential.
  `npm run race-test` fires parallel `create_order` calls at a real project; I would run it in CI
  against Supabase local.
- **Expiry inside the database.** I would use `pg_cron` instead of a daily Vercel cron; the Hobby
  plan only allows daily jobs.
- **Partial refunds and optional restock on refund.** Today stock is restored manually, with a
  reason.
- **End-to-end tests.** Playwright against Stripe test mode.

## Cut for time

- **Guest checkout.** An account is required, which keeps "My orders" and order ownership simple.
- **Server-side cart.** The cart lives in `localStorage` (cleared on sign-out), so it survives
  reloads but not a change of device.
- **Out of scope per the brief.** Email, shipping, tax and multi-currency are not handled;
  everything is priced in GBP.
- **Global stock-movement search.** The movement log is shown per product only.
