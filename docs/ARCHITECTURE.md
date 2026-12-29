# Architecture & conventions

## Layers (dependencies point downwards only)

```
src/app/**                 Next.js routes: pages (server components), server actions, route handlers.
                           Thin: parse input (zod) -> call a service -> render / return ActionResult.
src/components/**          Presentational React components. Client components only where interactivity needs it.
src/services/**            Use-case classes (CheckoutService, StripeWebhookProcessor, AdminOrderService, ...).
                           Receive collaborators via constructor (repositories, PaymentGateway) — no `new` of
                           infrastructure inside methods. One responsibility per class.
src/repositories/**        Data access classes wrapping an injected AppSupabaseClient. Map snake_case rows to
                           camelCase domain types (src/domain/types.ts). Convert PostgrestError with
                           fromPostgrestError(). No business rules.
src/domain/**              Pure TypeScript: types, OrderStateMachine, money helpers. No I/O.
src/lib/**                 Infrastructure: env, Supabase clients, Stripe client, auth/session guards, errors.
supabase/migrations/**     Schema, RLS, and the SQL functions that own every atomic write.
```

## Rules

- **Auth**: every server action / route handler that needs a user calls `requireUser()` or `requireAdmin()`
  from `src/lib/auth/session.ts` itself. Pages use `requireUserPage()` / `requireAdminPage()`.
  Middleware is only a convenience redirect.
- **Supabase clients**: `createSupabaseServerClient()` (user JWT, RLS applies) for everything user-initiated,
  including admin operations. `createServiceRoleClient()` only in: Stripe webhook, attaching the checkout
  session id, the expiry cron. Both modules are `server-only`.
- **Money**: integers in minor units everywhere. Prices always come from the database.
- **Writes**: order/stock writes go through SQL functions (`create_order`, `admin_adjust_stock`,
  `admin_update_order_status`, `apply_stripe_event`, ...). Product field edits use a direct
  `update` on `products` (RLS: admin only). New products use `admin_create_product`.
- **Errors**: throw `DomainError` subclasses from services; server actions wrap bodies in `runAction()` and
  return `ActionResult<T>`. Never swallow errors; unexpected ones are logged with context.
- **Validation**: zod schemas at the boundary (form data / JSON) in the action or route file.
- **Accessibility**: every input has a `<label>`; errors use `role="alert"`; interactive elements are
  real `<button>`/`<a>`; visible focus styles (Tailwind `focus-visible:` ring).
- **Styling**: Tailwind v4 with shadcn/ui primitives (`src/components/ui`, Radix-based), `motion` for animation (always honouring reduced-motion), `next-themes` for light/dark, `sonner` for toasts and `lucide-react` icons. Use the theme tokens defined in `src/app/globals.css` (`bg-background`, `text-muted-foreground`, `bg-card`, …) rather than hard-coded palette colours. Pages wrap their content in `Container` (`src/components/layout/container.tsx`); the root layout does not constrain width.
- **Components never import from `src/app`**: server actions are passed in as props by the page
  (e.g. `CartActions`, bound admin actions). Shared form primitives live in `src/components/forms`.
- **Repositories by caller**: `CatalogRepository` / `CustomerOrderRepository` (user client),
  `AdminProductRepository` / `AdminOrderRepository` (admin via RLS), `SystemOrderRepository` /
  `StripeEventRepository` (service role: webhook, checkout attach/compensation, expiry cron).
- **Shared helpers**: ids via `src/domain/ids.ts` (`idSchema`, `isId`), timestamps via
  `src/domain/datetime.ts` (`formatDateTime`), money via `src/domain/money.ts`.
- No dead code, no `any`, no commented-out code. `npm run lint` and `npx tsc --noEmit` must pass.
