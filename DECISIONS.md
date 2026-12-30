# Technical decisions

## Stock reservation and concurrency

I reserve stock by taking it off the shelf the moment an order is created, not when it is paid.
If payment doesn't happen, it goes back. Every change is logged in `stock_movements` with a reason.

This happens in one database function, `create_order()`, in one transaction, so it fully
happens or not at all:

1. It checks the request (at most 20 products, quantities 1 to 100).
2. It locks the customer, so their tabs go one at a time, and refuses a fourth unpaid order.
3. It locks each product's stock row (`SELECT … FOR UPDATE`), always in the same order (by product
   id). The fixed order stops overlapping carts deadlocking.
4. While holding the locks it checks the product is active and there is enough stock, takes the
   price from the database, creates the order with prices copied onto each line, and reduces the
   stock.

**Two buyers, one last unit.** The second buyer waits at the lock. When the first finishes, the
second sees zero left and gets a clear "not enough stock" error. A `CHECK (on_hand >= 0)` rule
means stock can never go negative. The browser only ever sends product ids and quantities; prices and totals always come from the database.

**Giving stock back.** Stock is returned in exactly one place: when an order becomes cancelled. That
step locks the order first, so two cancels at the same moment can't return the stock twice. An order
is cancelled when:

- Stripe tells us the checkout session expired. Stripe's page lasts 31 minutes and we hold stock
  for 35, so stock is never freed while the customer can still pay.
- A card is declined. We close the Stripe session first so a later retry can't pay for a cancelled
  order.
- The customer or admin cancels, or the daily clean-up job finds it expired.

Checkout also clears stale reservations on the products it needs, leaving orders with a Stripe
session to the webhook and the clean-up job.

## Webhook idempotency

Stripe can send an event twice, late, or alongside another. Two things make that harmless:

1. **A ledger of event ids.** `apply_stripe_event()` saves each Stripe event id in `stripe_events`
   **in the same transaction** as the order update. A repeated id is a `duplicate` and does
   nothing; two simultaneous copies can't both get in, as the id is the primary key. If
   processing fails, the id rolls back too and we return 500, so Stripe retries cleanly. The
   function locks the order row first, so two events for one order queue instead of deadlocking.
2. **Status changes that can't repeat.** Moving an order to the status it already has does
   nothing, so `checkout.session.completed` and `payment_intent.succeeded` for the same payment
   don't double up.

Before marking paid, we check the amount and currency. A payment we can't
accept (wrong amount, or an already-cancelled order) is recorded as a `conflict` and
**refunded automatically**.

Only the webhook can make an order `paid` or `refunded`; the success page just reads status.

**Refunds.** The admin's refund first marks the order "refund requested" under a lock, blocking
fulfilment. It then calls `refunds.create` with a per-order idempotency key, so repeated
clicks make one refund. The order becomes `refunded` when Stripe's `charge.refunded` arrives.

## RLS design

Security works in two layers. **Grants** say which actions a role may try at all; I removed
Supabase's default "allow everything" and granted back only what each role needs. **RLS policies**
then say which rows those actions can reach.

Anything that changes several tables at once (checkout, stock changes, status changes) has no
direct client access. It goes through database functions that check the caller's role
themselves. The webhook and cron functions can only be run with the server's service key.

| Table | Visitor | Customer | Admin |
|---|---|---|---|
| products | active only | active only | all, can edit |
| inventory, stock_movements | — | — | read (changes via functions) |
| orders, order items, history | — | own only | all (changes via functions) |
| profiles | — | own row, display name only | all |
| stripe_events | — | — | read |

Customers never read `inventory` directly; `get_storefront_products()` returns just what the shop
needs, including how many are available.

**The tricky one: `profiles`.**

- The admin role is stored in `profiles`, so the policy "admins can read all profiles" has to read
  `profiles` itself, which made the policy call itself in a loop. I moved the check into an
  `is_admin()` function that reads the table without going through RLS.
- Customers need to edit their own profile, but a row policy can't stop them from also setting
  `role = 'admin'`. A column grant can: customers may update `display_name` and nothing else.
- New sign-ups always get the `customer` role; anything the browser sends is ignored.

Admin access is checked on every admin page, in every admin action, and again inside every
database function.

## What I'd do differently with more time

- **Expiry inside the database.** I would use `pg_cron` instead of a daily Vercel cron; the Hobby
  plan only allows daily jobs.
- **Anti-hoarding beyond the pending cap.** One account can hold at most 3 unpaid orders (20
  products × 100 units each) for ~35 minutes, so abuse is bounded and self-healing, but many
  accounts could keep stock locked. I'd add a per-product hold limit per customer, shorter holds
  for scarce items, and rate limiting on checkout.

## Cut for time

- **Guest checkout.** An account is required, which keeps "My orders" and order ownership simple.
- **Server-side cart.** The cart lives in `localStorage` (cleared on sign-out), so it survives
  reloads but not a change of device.
- **Out of scope per the brief.** Email, shipping, tax and multi-currency are not handled;
  everything is priced in GBP.
- **Global stock-movement search.** The movement log is shown per product only.
