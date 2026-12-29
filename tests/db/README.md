# Database tests (PGlite)

Automated checks for `supabase/migrations/*.sql`. They run against
[PGlite](https://pglite.dev) (Postgres compiled to WASM, in-process), so you
don't need Docker, a Supabase project or network access.

```bash
npm run test:db        # tsx --test tests/db/*.test.ts
```

## How it works

`harness.ts` (`TestDatabase.create()`) runs these steps for each test file:

1. Starts a fresh in-memory PGlite instance.
2. Installs a **minimal Supabase shim**: the `anon`, `authenticated` and
   `service_role` roles (`service_role` has `BYPASSRLS`), `auth.users`,
   `auth.uid()` / `auth.role()` (they read `request.jwt.claim.*`, like
   PostgREST), and the `storage.buckets` / `storage.objects` tables with RLS
   on. It also issues Supabase's default privileges (`GRANT ALL` on tables,
   sequences and functions in `public` to the API roles) *before* the
   migrations, so the migrations' `REVOKE`s are really exercised.
3. Applies every migration in filename order.

`db.asUser(userId, role, fn)` runs `fn` in a transaction after
`SET LOCAL ROLE <role>` and setting the JWT claims, the same way PostgREST
does. `asAnon`, `asCustomer` and `asService` are shorthands. Fixtures
(`createUser`, `createProduct`, `createOrder`) are created as the owner, and
every test makes its own fixtures. Only `seed.test.ts` uses
`supabase/seed.sql`, and it is skipped if that file is missing.

## What is covered

| File | Covers |
| --- | --- |
| `rls.test.ts` | Anon/customer/admin visibility, column privilege on `profiles.role`, direct writes denied, execute privileges on service-only and internal functions, admin RPC role checks, storage bucket policies |
| `create-order.test.ts` | Pricing from the DB, line snapshots, stock reservation + movements + history, merging duplicate lines, every `invalid_items` branch, `insufficient_stock` detail, inactive/unknown product, mixed currency, pending-order cap |
| `concurrency.test.ts` | Last-unit outcome, `on_hand >= 0` constraint, lock usage checked through `pg_get_functiondef` |
| `state-machine.test.ts` | Allowed and forbidden admin transitions, terminal states, release-exactly-once on cancel (admin and system), refund request/recording, `defer_expiry_check` |
| `stripe-events.test.ts` | `apply_stripe_event` outcomes: applied / duplicate / noop / conflict (amount, currency, cancelled order) / ignored, refunds (including refund-before-paid), unknown order, invalid action |
| `storefront.test.ts` | `get_storefront_products` availability for anon, inactive products hidden, reservations reflected |
| `seed.test.ts` | `seed.sql` applies cleanly on top of the migrations |

## Limitations

- **No real concurrency.** PGlite is a single connection, so two transactions
  can't be raced against each other here. The suite checks the last-unit case
  sequentially (the second order fails with `insufficient_stock`). It then
  checks the function source to confirm that `create_order` locks inventory
  rows with `FOR UPDATE` in `product_id` order and takes a per-user advisory
  lock, and that `_transition_order`, `apply_stripe_event` and
  `admin_adjust_stock` lock their rows. To test true parallel checkout, run two
  `psql` sessions against `supabase start`.
- The Supabase shim covers only what the migrations use. Real GoTrue,
  PostgREST and Storage behaviour (JWT verification, the storage API) is out of
  scope.
- The database is a recent Postgres (PGlite 0.6). Supabase may run an older
  major version. The migrations avoid version-specific features.
