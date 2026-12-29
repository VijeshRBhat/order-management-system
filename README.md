# Order Management System

A small, production-shaped e-commerce system with three parts: a storefront, stock management and
an admin panel.

**Stack:** Next.js 15 (App Router, TypeScript) · Supabase (Postgres + RLS, Auth, Storage) ·
Stripe Checkout (test mode) · Vercel

- Design write-up: [DECISIONS.md](DECISIONS.md) covers concurrency, idempotency, RLS, trade-offs
  and cuts.
- Code layout and conventions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

| | |
|---|---|
| Storefront | https://vijesh-order-management.vercel.app |
| Admin panel (separate app) | https://vijesh-order-admin.vercel.app |
| Test accounts | Customer and admin credentials are shared with the submission, not committed to this public repo |

## Features

- **Storefront**
  - Product list and detail pages showing live availability.
  - Cart stored in `localStorage`; quantities are capped at the stock available.
  - Checkout goes to Stripe Checkout; prices are calculated server-side.
  - Order confirmation page and a "My orders" page with status history. An unpaid order can be
    resumed ("Pay now") or cancelled, which releases its stock immediately.
- **Stock**
  - Stock is decremented atomically with `SELECT … FOR UPDATE` inside `create_order()`.
  - Stock is released on expiry, on payment failure or on cancel.
  - Every change is written to the `stock_movements` audit log.
- **Admin** (`/admin`)
  - Product CRUD with image upload to Supabase Storage.
  - Stock adjustments with a required reason.
  - Order list with a status filter and search by order ID or email.
  - Order detail with line items, payment references, Stripe event log and status timeline.
  - Fulfil and cancel actions; full refunds via the Stripe API.
- **Payments**
  - The webhook verifies the Stripe signature and is idempotent (event-id ledger plus the order
    state machine).
  - An order becomes `paid` / `refunded` **only** through the webhook.

## Project layout

```
supabase/migrations/   schema, SQL functions, RLS, storage policies (apply in filename order)
supabase/seed.sql      categories, sample products + inventory (generated from scripts/lib/catalog-data.ts)
supabase/seed-images/  product photos (credits: docs/IMAGE_CREDITS.md)
scripts/               seed-users, seed-catalog, seed-images, promote-admin, race-test
src/app/               storefront routes ((auth), products, category, search, cart, orders, api/stripe/webhook, api/cron)
apps/admin/            the admin panel: a separate Next.js app (npm workspace @oms/admin) that imports src/
src/services/          use cases: checkout, webhooks, admin, payments gateway
src/repositories/      typed data access over the Supabase client
src/domain/            pure types, order state machine, money helpers
src/lib/               env, Supabase/Stripe clients, auth guards, errors
tests/db/              PGlite test suite for migrations, RLS and SQL functions
```

## Local setup

Prerequisites: Node 20+, a Supabase project (the free tier is fine), a Stripe account in test mode
and the [Stripe CLI](https://docs.stripe.com/stripe-cli).

### 1. Install

```bash
npm install
cp .env.example .env.local   # then fill it in, see below
```

### 2. Environment variables

| Variable | Where it comes from | Exposed to browser? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API | yes |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API (anon / publishable key) | yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API (service_role / secret key) | **no**: server only |
| `STRIPE_SECRET_KEY` | Stripe Dashboard (test mode) → Developers → API keys (`sk_test_…`) | **no** |
| `STRIPE_WEBHOOK_SECRET` | `stripe listen` output locally, or the endpoint's signing secret in production (`whsec_…`) | **no** |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally, the Vercel URL in production | yes |
| `CRON_SECRET` | Any random string of 16+ characters (`openssl rand -hex 32`) | **no** |
| `SEED_*` | Credentials for the test accounts created by `npm run seed:users` | **no** (local only) |

The server-only values are read through `src/lib/env.ts`, which imports `server-only`. If a client
component imports it, the build fails.

### 3. Database

Apply the migrations in filename order, then the seed. Use either option.

- **Supabase CLI**
  ```bash
  npx supabase link --project-ref <ref>
  npx supabase db push
  ```
  Then run `supabase/seed.sql` in the SQL editor.
- **SQL editor:** paste each file from `supabase/migrations/` in order, then `supabase/seed.sql`.

Then set up Supabase Auth (Authentication → URL Configuration):

- **Site URL:** `http://localhost:3000` (your Vercel URL in production).
- **Redirect URLs:** add `http://localhost:3000/auth/confirm` and
  `https://<your-app>.vercel.app/auth/confirm`.

### 4. Seed the test users (customer + admin)

```bash
npm run seed:users          # creates SEED_ADMIN_* and SEED_CUSTOMER_* (email pre-confirmed), sets admin role
npm run promote-admin -- someone@example.com   # promote any existing user to admin
```

Then upload the sample product images to Supabase Storage (bucket `product-images`) and link them to the seeded products:

```bash
npm run seed:catalog        # upserts categories + products (never changes existing stock/price/name)
npm run seed:images         # uploads supabase/seed-images/<SKU>.jpg, sets products.image_path; idempotent
```

The role lives in `public.profiles.role`. Sign-up always creates a `customer`. The only ways to get
an admin are the script above or this SQL, run as the database owner:
`update public.profiles set role = 'admin' where email = '…';`

### 5. Run the app and forward Stripe webhooks

```bash
npm run dev                  # http://localhost:3000 (Next binds to localhost by default)

# in a second terminal
stripe login
stripe listen --forward-to localhost:3000/api/stripe/webhook \
  --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,payment_intent.succeeded,payment_intent.payment_failed,charge.refunded
```

Copy the `whsec_…` that `stripe listen` prints into `STRIPE_WEBHOOK_SECRET`, then restart
`npm run dev`.

### 6. Try it

- **Successful payment:** card `4242 4242 4242 4242`, any future expiry date, any CVC. The order
  shows *Pending payment* until the webhook arrives, then *Paid*.
- **Declined card:** `4000 0000 0000 0002`. The `payment_intent.payment_failed` handler expires the
  Checkout session, cancels the order and releases its stock.
- **Replay a webhook:**
  ```bash
  stripe events list --limit 5                 # pick an event id
  stripe events resend evt_…                   # the endpoint answers {"outcome":"duplicate"}
  ```
  The order status, stock and history do not change.
- **Refund:** as admin, open a paid order and click *Refund*. The status moves to *Refunded* when
  the `charge.refunded` webhook arrives.

## Quality checks

```bash
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run test:db     # applies every migration to in-process Postgres (PGlite) and tests RLS,
                    # create_order, the state machine and webhook idempotency
npm run build
```

PGlite has a single connection, so `test:db` cannot run two transactions in parallel. For a real
concurrency check against your Supabase project, run `npm run race-test`. It creates temporary
products and 10 confirmed test users, fires simultaneous `create_order` calls (last unit, 3 units,
and two products locked in opposite order), asserts that stock is never oversold and no deadlock
occurs, then deletes everything it created.

## Admin app

The admin panel is its own Next.js app in `apps/admin`, deployed as a separate Vercel project on its
own origin (separate session cookies, `noindex`, admin-only sign-in, smaller blast radius). It shares
the domain, repositories, services and UI components in `src/` (tsconfig alias `@/*` →
`../../src/*`, `experimental.externalDir`), so there is one backend codebase. The storefront
308-redirects `/admin/*` to `NEXT_PUBLIC_ADMIN_URL`.

```bash
npm run dev:admin           # http://localhost:3001
npm run build:admin
```

Admin env (`apps/admin/.env.example`): Supabase URL/anon key, `SUPABASE_SERVICE_ROLE_KEY`,
`STRIPE_SECRET_KEY`, `NEXT_PUBLIC_SITE_URL` (admin URL), `NEXT_PUBLIC_STOREFRONT_URL`. Vercel project:
root directory `apps/admin`, "include files outside the root directory" on.

## Deploying to Vercel

1. Push the repository to GitHub and import it in Vercel. Framework preset: Next.js.
2. Add every variable from `.env.example` except `SEED_*` under Project → Settings → Environment
   Variables. Set `NEXT_PUBLIC_SITE_URL` to the production URL.
3. In the Stripe Dashboard (test mode), go to Developers → Webhooks → Add endpoint:
   - **URL:** `https://<your-app>.vercel.app/api/stripe/webhook`
   - **Events:** the list from step 5 above.
   - Copy the endpoint's signing secret into `STRIPE_WEBHOOK_SECRET` and redeploy.
4. Add the production URL to the Supabase Auth Site URL and Redirect URLs.
5. `vercel.json` registers a daily cron, `/api/cron/release-expired`. Vercel sends
   `Authorization: Bearer $CRON_SECRET` automatically. This is a safety net: Stripe's
   `checkout.session.expired` event is the main way reserved stock is released.

## Security notes

- RLS is enabled on every table. Default Supabase grants are revoked, and the minimum is granted
  back with column-level grants.
- The service-role key is used in only three places: the webhook, attaching the checkout session
  id, and the cron. It is never used for reads a user initiates. Both modules import
  `server-only`.
- Admin access is checked at three layers: the `/admin` layout (`requireAdminPage`), every server
  action (`requireAdmin`), and in the database (`is_admin()` inside each RPC and policy).
- Product images go in a public-read bucket because they appear on the public storefront. Only
  admins can write to it, and file type and size are checked on the server.
