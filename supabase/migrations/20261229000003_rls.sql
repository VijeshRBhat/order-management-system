-- Row Level Security + table privileges.
--
-- Two layers: GRANTs decide which operations a role may attempt at all
-- (least privilege, column-level where needed); RLS policies decide which
-- rows. All multi-step writes (orders, stock) go through SECURITY DEFINER
-- functions in 20261229000002_functions.sql, so clients get no direct write
-- grants on those tables.
--
-- `(select public.is_admin())` / `(select auth.uid())` are wrapped in
-- sub-selects so Postgres evaluates them once per statement, not per row.

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.inventory enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.stock_movements enable row level security;
alter table public.stripe_events enable row level security;

-- Start from zero: Supabase grants ALL on public tables to anon/authenticated.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- ---------------------------------------------------------------------------
-- profiles: users see their own row, admins see all. Users may change only
-- display_name (column grant) — never role.
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

create policy "profiles: read own or admin"
on public.profiles for select
to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles: update own"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- products: anonymous and customers read active products; admins read all
-- and may edit. Creation goes through admin_create_product() so inventory and
-- the movement log are written atomically. No deletes (deactivate instead;
-- order_items reference products).
-- ---------------------------------------------------------------------------
grant select on public.products to anon, authenticated;
grant update (sku, name, description, price_minor, image_path, active)
  on public.products to authenticated;

create policy "products: anon reads active"
on public.products for select
to anon
using (active);

create policy "products: read active or admin"
on public.products for select
to authenticated
using (active or (select public.is_admin()));

create policy "products: admin update"
on public.products for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- inventory + stock_movements: admin read only. Writes via admin_adjust_stock()
-- / create_order() / order cancellation, which always append a movement row.
-- ---------------------------------------------------------------------------
grant select on public.inventory to authenticated;
grant select on public.stock_movements to authenticated;

create policy "inventory: admin read"
on public.inventory for select
to authenticated
using ((select public.is_admin()));

create policy "stock_movements: admin read"
on public.stock_movements for select
to authenticated
using ((select public.is_admin()));

-- ---------------------------------------------------------------------------
-- orders, order_items, order_status_history: customers read their own,
-- admins read all. Every write goes through a state-machine function.
-- ---------------------------------------------------------------------------
grant select on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant select on public.order_status_history to authenticated;

create policy "orders: read own or admin"
on public.orders for select
to authenticated
using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "order_items: read own or admin"
on public.order_items for select
to authenticated
using (
  (select public.is_admin())
  or exists (
    select 1 from public.orders o
    where o.id = order_items.order_id and o.user_id = (select auth.uid())
  )
);

create policy "order_status_history: read own or admin"
on public.order_status_history for select
to authenticated
using (
  (select public.is_admin())
  or exists (
    select 1 from public.orders o
    where o.id = order_status_history.order_id and o.user_id = (select auth.uid())
  )
);

-- ---------------------------------------------------------------------------
-- stripe_events: admin read (shown on order detail). Written by service_role
-- only, which bypasses RLS.
-- ---------------------------------------------------------------------------
grant select on public.stripe_events to authenticated;

create policy "stripe_events: admin read"
on public.stripe_events for select
to authenticated
using ((select public.is_admin()));
