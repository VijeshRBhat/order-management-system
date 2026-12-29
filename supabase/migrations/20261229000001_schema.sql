-- Core schema: profiles, catalogue, inventory, orders, audit logs, Stripe idempotency.
-- Money is always stored in minor units (pence) as integers.

create type public.app_role as enum ('customer', 'admin');

create type public.order_status as enum (
  'pending_payment',
  'paid',
  'fulfilled',
  'cancelled',
  'refunded'
);

create type public.stock_movement_reason as enum (
  'initial_stock',
  'admin_adjustment',
  'order_reserved',
  'order_released'
);

create type public.status_change_source as enum (
  'customer',
  'admin',
  'stripe_webhook',
  'system'
);

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------------
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per auth user. Role lives here and is never client-writable.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text check (char_length(display_name) <= 100),
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- Create a profile for every new auth user. Role is always 'customer';
-- user-supplied metadata is only trusted for the display name.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    nullif(left(new.raw_user_meta_data ->> 'display_name', 100), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique check (sku ~ '^[A-Z0-9][A-Z0-9-]{1,63}$'),
  name text not null check (char_length(name) between 1 and 200),
  description text not null default '' check (char_length(description) <= 5000),
  price_minor integer not null check (price_minor > 0),
  currency text not null default 'gbp' check (currency ~ '^[a-z]{3}$'),
  image_path text check (char_length(image_path) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_active_idx on public.products (active, created_at desc);

create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- inventory: on_hand is the quantity available to sell. Reservation is
-- implemented as an immediate decrement at order creation (see DECISIONS.md),
-- so on_hand never needs a separate "reserved" column.
-- ---------------------------------------------------------------------------
create table public.inventory (
  product_id uuid primary key references public.products (id) on delete restrict,
  on_hand integer not null default 0 check (on_hand >= 0),
  updated_at timestamptz not null default now()
);

create trigger inventory_set_updated_at
before update on public.inventory
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- orders
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  customer_email text not null,
  status public.order_status not null default 'pending_payment',
  currency text not null check (currency ~ '^[a-z]{3}$'),
  total_minor integer not null check (total_minor > 0),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text unique,
  stripe_refund_id text,
  -- Set under the row lock before the Stripe refund call, so a concurrent
  -- fulfil cannot slip in while the refund is in flight.
  refund_requested_at timestamptz,
  reservation_expires_at timestamptz not null,
  -- Last time the expiry cron looked at this order and had to leave it
  -- pending; least-recently-checked orders are scanned first.
  expiry_checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_status_created_idx on public.orders (status, created_at desc);
create index orders_customer_email_idx on public.orders (lower(customer_email));
create index orders_pending_expiry_idx
  on public.orders (expiry_checked_at nulls first, reservation_expires_at)
  where status = 'pending_payment';

create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- order_items: name, SKU and unit price are snapshotted at order time.
-- ---------------------------------------------------------------------------
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  sku text not null,
  product_name text not null,
  unit_price_minor integer not null check (unit_price_minor > 0),
  quantity integer not null check (quantity between 1 and 100),
  line_total_minor integer generated always as (unit_price_minor * quantity) stored,
  unique (order_id, product_id)
);

create index order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------------
-- order_status_history: append-only timeline of every status change.
-- ---------------------------------------------------------------------------
create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  source public.status_change_source not null,
  actor_id uuid references public.profiles (id) on delete set null,
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now()
);

create index order_status_history_order_idx
  on public.order_status_history (order_id, created_at);

-- ---------------------------------------------------------------------------
-- stock_movements: append-only audit log of every inventory change.
-- ---------------------------------------------------------------------------
create table public.stock_movements (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete restrict,
  delta integer not null check (delta <> 0),
  on_hand_after integer not null check (on_hand_after >= 0),
  reason public.stock_movement_reason not null,
  reference text check (char_length(reference) <= 200),
  note text check (char_length(note) <= 500),
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index stock_movements_product_idx
  on public.stock_movements (product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- stripe_events: one row per processed Stripe event id (idempotency key).
-- ---------------------------------------------------------------------------
create table public.stripe_events (
  id text primary key,
  type text not null,
  order_id uuid references public.orders (id) on delete set null,
  outcome text not null check (outcome in ('applied', 'noop', 'conflict', 'ignored')),
  processed_at timestamptz not null default now()
);

create index stripe_events_order_idx on public.stripe_events (order_id);
