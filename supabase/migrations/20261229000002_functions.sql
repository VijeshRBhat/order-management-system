-- Business logic that must be atomic lives in the database.
--
-- Error contract: every expected failure raises SQLSTATE P0001 with a stable
-- snake_case MESSAGE (the error code the app maps to a domain error) and an
-- optional JSON DETAIL. See src/lib/errors.ts.

-- ---------------------------------------------------------------------------
-- Role check used by RLS policies. SECURITY DEFINER so policies on profiles
-- can call it without recursing into profiles' own RLS.
-- ---------------------------------------------------------------------------
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Order state machine (single source of truth; mirrored in src/domain).
-- ---------------------------------------------------------------------------
create function public.order_transition_allowed(
  p_from public.order_status,
  p_to public.order_status
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select (p_from::text, p_to::text) in (
    ('pending_payment', 'paid'),
    ('pending_payment', 'cancelled'),
    ('paid', 'fulfilled'),
    ('paid', 'refunded')
  );
$$;

-- Return reserved stock for every line of an order. Caller must hold the
-- order row lock.
create function public._release_order_stock(p_order_id uuid, p_actor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
  v_after integer;
begin
  for v_item in
    select product_id, quantity
    from public.order_items
    where order_id = p_order_id
    order by product_id
  loop
    update public.inventory
    set on_hand = on_hand + v_item.quantity
    where product_id = v_item.product_id
    returning on_hand into v_after;

    insert into public.stock_movements
      (product_id, delta, on_hand_after, reason, reference, actor_id)
    values
      (v_item.product_id, v_item.quantity, v_after, 'order_released', p_order_id::text, p_actor);
  end loop;
end;
$$;

-- The only code path that changes orders.status. Locks the order row, so
-- concurrent transitions serialise; a repeated transition to the current
-- status is a no-op (second layer of idempotency behind stripe_events).
create function public._transition_order(
  p_order_id uuid,
  p_to public.order_status,
  p_source public.status_change_source,
  p_actor uuid,
  p_note text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_from public.order_status;
begin
  select status into v_from
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order_not_found' using errcode = 'P0001';
  end if;

  if v_from = p_to then
    return 'noop';
  end if;

  if not public.order_transition_allowed(v_from, p_to) then
    raise exception 'invalid_transition'
      using errcode = 'P0001',
            detail = json_build_object('from', v_from, 'to', p_to)::text;
  end if;

  update public.orders set status = p_to where id = p_order_id;

  insert into public.order_status_history
    (order_id, from_status, to_status, source, actor_id, note)
  values
    (p_order_id, v_from, p_to, p_source, p_actor, p_note);

  if p_to = 'cancelled' then
    perform public._release_order_stock(p_order_id, p_actor);
  end if;

  return 'applied';
end;
$$;

-- ---------------------------------------------------------------------------
-- create_order: called by an authenticated customer. Prices and availability
-- come from the database only; the client supplies product ids + quantities.
--
-- Concurrency: inventory rows are locked with SELECT ... FOR UPDATE in
-- product_id order (consistent lock order => no deadlocks between two carts
-- sharing products). The stock check and decrement happen under that lock in
-- the same transaction, so two buyers can never both take the last unit.
-- ---------------------------------------------------------------------------
create function public.create_order(p_items jsonb)
returns table (
  order_id uuid,
  total_minor integer,
  currency text,
  reservation_expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_max_lines constant integer := 20;
  c_max_qty constant integer := 100;
  c_max_pending constant integer := 3;
  v_user uuid := auth.uid();
  v_email text;
  v_order uuid;
  v_total bigint := 0;
  v_currency text;
  v_expires timestamptz := now() + interval '35 minutes';
  v_line record;
  v_product record;
  v_lines jsonb := '[]'::jsonb;
  v_after integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;

  if p_items is null
     or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0
     or jsonb_array_length(p_items) > c_max_lines
     or exists (
       select 1 from jsonb_array_elements(p_items) as e
       where jsonb_typeof(e) <> 'object'
          or coalesce(e ->> 'product_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          or jsonb_typeof(e -> 'quantity') <> 'number'
          or (e ->> 'quantity') !~ '^[0-9]{1,3}$'
     )
  then
    raise exception 'invalid_items' using errcode = 'P0001';
  end if;

  select p.email into v_email from public.profiles p where p.id = v_user;
  if not found then
    raise exception 'profile_not_found' using errcode = 'P0001';
  end if;

  -- Serialise checkouts per user so the pending-order cap cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  if (select count(*) from public.orders o
      where o.user_id = v_user and o.status = 'pending_payment') >= c_max_pending then
    raise exception 'too_many_pending_orders' using errcode = 'P0001';
  end if;

  -- Pass 1: lock, validate and price every line.
  for v_line in
    select (e ->> 'product_id')::uuid as product_id,
           sum((e ->> 'quantity')::integer)::integer as quantity
    from jsonb_array_elements(p_items) as e
    group by 1
    order by 1
  loop
    if v_line.quantity < 1 or v_line.quantity > c_max_qty then
      raise exception 'invalid_items' using errcode = 'P0001';
    end if;

    select pr.id, pr.sku, pr.name, pr.price_minor, pr.currency, pr.active, inv.on_hand
    into v_product
    from public.products pr
    join public.inventory inv on inv.product_id = pr.id
    where pr.id = v_line.product_id
    for update of inv;

    if not found or not v_product.active then
      raise exception 'product_unavailable'
        using errcode = 'P0001',
              detail = json_build_object('product_id', v_line.product_id)::text;
    end if;

    if v_product.on_hand < v_line.quantity then
      raise exception 'insufficient_stock'
        using errcode = 'P0001',
              detail = json_build_object(
                'product_id', v_product.id,
                'sku', v_product.sku,
                'requested', v_line.quantity,
                'available', v_product.on_hand
              )::text;
    end if;

    if v_currency is null then
      v_currency := v_product.currency;
    elsif v_currency <> v_product.currency then
      raise exception 'mixed_currency' using errcode = 'P0001';
    end if;

    v_total := v_total + (v_product.price_minor::bigint * v_line.quantity);
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id,
      'sku', v_product.sku,
      'name', v_product.name,
      'unit_price_minor', v_product.price_minor,
      'quantity', v_line.quantity
    );
  end loop;

  if v_total > 99999999 then
    raise exception 'order_total_too_large' using errcode = 'P0001';
  end if;

  -- Pass 2: persist the order, snapshot the lines, decrement stock.
  insert into public.orders
    (user_id, customer_email, status, currency, total_minor, reservation_expires_at)
  values
    (v_user, v_email, 'pending_payment', v_currency, v_total::integer, v_expires)
  returning id into v_order;

  for v_line in
    select * from jsonb_to_recordset(v_lines) as l(
      product_id uuid, sku text, name text, unit_price_minor integer, quantity integer
    )
  loop
    insert into public.order_items
      (order_id, product_id, sku, product_name, unit_price_minor, quantity)
    values
      (v_order, v_line.product_id, v_line.sku, v_line.name, v_line.unit_price_minor, v_line.quantity);

    update public.inventory
    set on_hand = on_hand - v_line.quantity
    where product_id = v_line.product_id
    returning on_hand into v_after;

    insert into public.stock_movements
      (product_id, delta, on_hand_after, reason, reference, actor_id)
    values
      (v_line.product_id, -v_line.quantity, v_after, 'order_reserved', v_order::text, v_user);
  end loop;

  insert into public.order_status_history
    (order_id, from_status, to_status, source, actor_id, note)
  values
    (v_order, null, 'pending_payment', 'customer', v_user, 'Order created; stock reserved');

  return query select v_order, v_total::integer, v_currency, v_expires;
end;
$$;

-- ---------------------------------------------------------------------------
-- Server-only (service_role) helpers used by checkout, webhook and cron.
-- ---------------------------------------------------------------------------
create function public.attach_checkout_session(p_order_id uuid, p_session_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.orders
  set stripe_checkout_session_id = p_session_id
  where id = p_order_id
    and status = 'pending_payment'
    and stripe_checkout_session_id is null;

  if not found then
    raise exception 'order_not_attachable' using errcode = 'P0001';
  end if;
end;
$$;

-- p_payment_intent_id: when the cron cancels an order whose payment was
-- refunded, the PaymentIntent is recorded so a late "paid" webhook for it is
-- recognised as that same (already returned) payment and not refunded again.
create function public.cancel_order_system(
  p_order_id uuid,
  p_note text,
  p_payment_intent_id text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_payment_intent_id is not null then
    update public.orders
    set stripe_payment_intent_id = p_payment_intent_id
    where id = p_order_id
      and status = 'pending_payment'
      and stripe_payment_intent_id is null;
  end if;

  return public._transition_order(p_order_id, 'cancelled', 'system', null, p_note);
end;
$$;

-- The expiry cron had to leave these orders pending (payment still landing,
-- or the release failed). Stamping them moves them behind never-checked
-- orders in the next scan, so they cannot monopolise the batch.
create function public.defer_expiry_check(p_order_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders
  set expiry_checked_at = now()
  where id = any (p_order_ids) and status = 'pending_payment';
$$;

-- Fast-path idempotency check used before any Stripe-side side effects.
create function public.is_stripe_event_processed(p_event_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.stripe_events where id = p_event_id);
$$;

-- Apply a verified Stripe event exactly once. The stripe_events insert and the
-- order transition commit (or roll back) together, so a crash mid-way leaves
-- no record and Stripe's retry reprocesses the event cleanly.
--
-- p_action: 'mark_paid' | 'cancel' | 'mark_refunded' | 'none'
-- returns : 'duplicate' | 'applied' | 'noop' | 'conflict' | 'ignored'
create function public.apply_stripe_event(
  p_event_id text,
  p_event_type text,
  p_order_id uuid,
  p_action text,
  p_payment_intent_id text default null,
  p_amount_minor integer default null,
  p_currency text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_outcome text;
  v_target public.order_status;
  v_note text;
begin
  if p_action not in ('mark_paid', 'cancel', 'mark_refunded', 'none') then
    raise exception 'invalid_event_action' using errcode = 'P0001';
  end if;

  -- Claim the event id. A concurrent duplicate delivery blocks here on the
  -- primary key until the first transaction finishes, then sees the row.
  -- order_id is only referenced if it exists (FK), so an event for an unknown
  -- order is recorded as 'ignored' instead of failing and being retried forever.
  insert into public.stripe_events (id, type, order_id, outcome)
  values (
    p_event_id,
    p_event_type,
    (select o.id from public.orders o where o.id = p_order_id),
    'ignored'
  )
  on conflict (id) do nothing;

  if not found then
    return 'duplicate';
  end if;

  if p_action = 'none' or p_order_id is null then
    return 'ignored';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return 'ignored';
  end if;

  v_target := case p_action
    when 'mark_paid' then 'paid'::public.order_status
    when 'cancel' then 'cancelled'::public.order_status
    else 'refunded'::public.order_status
  end;

  v_note := format('Stripe %s (%s)', p_event_type, p_event_id);

  if p_action = 'mark_paid'
     and (p_amount_minor is distinct from v_order.total_minor
          or p_currency is distinct from v_order.currency) then
    -- The app refunds a conflicting payment. The session is complete, so no
    -- other payment can arrive for a still-pending order: cancel it now to
    -- release its stock instead of leaving it pending forever.
    if v_order.status = 'pending_payment' then
      perform public._transition_order(
        p_order_id, 'cancelled', 'stripe_webhook', null,
        v_note || ': payment does not match the order total; refunded'
      );
    end if;
    v_outcome := 'conflict';
  elsif p_action = 'mark_refunded'
        and v_order.status = 'pending_payment'
        and p_payment_intent_id is not null then
    -- Refunded before the paid event was processed: the money is back with
    -- the customer, so the order must never become paid. Cancel it (releasing
    -- stock) and record the PaymentIntent, so the late paid event resolves
    -- as a conflict for the same payment and is not refunded again.
    update public.orders
    set stripe_payment_intent_id = p_payment_intent_id
    where id = p_order_id and stripe_payment_intent_id is null;
    v_outcome := public._transition_order(
      p_order_id, 'cancelled', 'stripe_webhook', null,
      v_note || ': refunded before payment was confirmed'
    );
  elsif p_action = 'mark_refunded' and v_order.status = 'cancelled' then
    -- e.g. the automatic refund of a conflicting payment: nothing to change.
    v_outcome := 'noop';
  elsif v_order.status = v_target then
    v_outcome := 'noop';
  elsif not public.order_transition_allowed(v_order.status, v_target) then
    v_outcome := 'conflict';
  else
    if p_action = 'mark_paid' and p_payment_intent_id is not null then
      update public.orders
      set stripe_payment_intent_id = p_payment_intent_id
      where id = p_order_id;
    end if;

    v_outcome := public._transition_order(p_order_id, v_target, 'stripe_webhook', null, v_note);
  end if;

  update public.stripe_events set outcome = v_outcome where id = p_event_id;
  return v_outcome;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storefront read model. Anonymous users cannot read inventory directly, so
-- availability is exposed only through this narrow, active-products-only view.
-- ---------------------------------------------------------------------------
create function public.get_storefront_products(p_product_ids uuid[] default null)
returns table (
  id uuid,
  sku text,
  name text,
  description text,
  price_minor integer,
  currency text,
  image_path text,
  available integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.sku, p.name, p.description, p.price_minor, p.currency,
         p.image_path, coalesce(i.on_hand, 0)
  from public.products p
  left join public.inventory i on i.product_id = p.id
  where p.active
    and (p_product_ids is null or p.id = any (p_product_ids))
  order by p.created_at desc, p.id;
$$;

-- ---------------------------------------------------------------------------
-- Admin RPCs. Each verifies the caller's role from the database.
-- ---------------------------------------------------------------------------
create function public._assert_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_authorized' using errcode = 'P0001';
  end if;
end;
$$;

create function public.admin_create_product(
  p_sku text,
  p_name text,
  p_description text,
  p_price_minor integer,
  p_initial_stock integer,
  p_active boolean default true,
  p_image_path text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform public._assert_admin();

  if p_initial_stock is null or p_initial_stock < 0 or p_initial_stock > 1000000 then
    raise exception 'invalid_adjustment' using errcode = 'P0001';
  end if;

  insert into public.products (sku, name, description, price_minor, active, image_path)
  values (upper(p_sku), p_name, coalesce(p_description, ''), p_price_minor, p_active, p_image_path)
  returning id into v_id;

  insert into public.inventory (product_id, on_hand) values (v_id, p_initial_stock);

  if p_initial_stock > 0 then
    insert into public.stock_movements
      (product_id, delta, on_hand_after, reason, reference, actor_id)
    values
      (v_id, p_initial_stock, p_initial_stock, 'initial_stock', 'product_created', auth.uid());
  end if;

  return v_id;
end;
$$;

create function public.admin_adjust_stock(p_product_id uuid, p_delta integer, p_note text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_on_hand integer;
begin
  perform public._assert_admin();

  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000000
     or p_note is null or char_length(btrim(p_note)) = 0 or char_length(p_note) > 500 then
    raise exception 'invalid_adjustment' using errcode = 'P0001';
  end if;

  select on_hand into v_on_hand
  from public.inventory
  where product_id = p_product_id
  for update;

  if not found then
    raise exception 'product_not_found' using errcode = 'P0001';
  end if;

  if v_on_hand + p_delta < 0 then
    raise exception 'insufficient_stock'
      using errcode = 'P0001',
            detail = json_build_object(
              'product_id', p_product_id,
              'requested', -p_delta,
              'available', v_on_hand
            )::text;
  end if;

  update public.inventory
  set on_hand = on_hand + p_delta
  where product_id = p_product_id
  returning on_hand into v_on_hand;

  insert into public.stock_movements
    (product_id, delta, on_hand_after, reason, reference, note, actor_id)
  values
    (p_product_id, p_delta, v_on_hand, 'admin_adjustment', 'admin', btrim(p_note), auth.uid());

  return v_on_hand;
end;
$$;

-- Admins may only fulfil paid orders or cancel unpaid ones. 'paid' and
-- 'refunded' are reachable exclusively through verified Stripe webhooks.
create function public.admin_update_order_status(
  p_order_id uuid,
  p_to public.order_status,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.order_status;
  v_refund_requested_at timestamptz;
begin
  perform public._assert_admin();

  if p_to not in ('fulfilled', 'cancelled') then
    raise exception 'transition_not_permitted'
      using errcode = 'P0001',
            detail = json_build_object('to', p_to)::text;
  end if;

  -- Lock the row before checking for a pending refund, so a concurrent
  -- admin_request_refund cannot slip in between the check and the
  -- transition. A paid order with a refund requested may only become refunded
  -- (via the charge.refunded webhook), never fulfilled.
  select status, refund_requested_at into v_status, v_refund_requested_at
  from public.orders
  where id = p_order_id
  for update;

  if p_to = 'fulfilled' and v_status = 'paid' and v_refund_requested_at is not null then
    raise exception 'invalid_transition'
      using errcode = 'P0001',
            detail = json_build_object('from', v_status, 'to', p_to, 'reason', 'refund_requested')::text;
  end if;

  return public._transition_order(p_order_id, p_to, 'admin', auth.uid(), p_note);
end;
$$;

-- Step 1 of an admin refund, before Stripe is called: marks the refund as
-- requested under the row lock, which blocks fulfilment from then on.
-- Returns 'requested', or 'already_refunded' if the charge.refunded webhook
-- has already moved the order.
create function public.admin_request_refund(p_order_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.order_status;
begin
  perform public._assert_admin();

  select status into v_status
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'order_not_found' using errcode = 'P0001';
  end if;

  if v_status = 'refunded' then
    return 'already_refunded';
  end if;

  if v_status <> 'paid' then
    raise exception 'invalid_transition'
      using errcode = 'P0001',
            detail = json_build_object('from', v_status, 'to', 'refunded')::text;
  end if;

  update public.orders
  set refund_requested_at = coalesce(refund_requested_at, now())
  where id = p_order_id;

  return 'requested';
end;
$$;

-- Step 2, after Stripe accepted the refund: stores its id. The webhook may
-- already have moved the order to 'refunded', which is success too.
create function public.admin_record_refund_request(p_order_id uuid, p_refund_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public._assert_admin();

  update public.orders
  set stripe_refund_id = p_refund_id,
      refund_requested_at = coalesce(refund_requested_at, now())
  where id = p_order_id and status in ('paid', 'refunded');

  if not found then
    raise exception 'invalid_transition'
      using errcode = 'P0001',
            detail = json_build_object('to', 'refunded')::text;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Execute privileges. Postgres grants EXECUTE to PUBLIC by default and
-- Supabase additionally grants to anon/authenticated, so revoke everything
-- and grant back explicitly.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.get_storefront_products(uuid[]) to anon, authenticated;
grant execute on function public.create_order(jsonb) to authenticated;
grant execute on function public.admin_create_product(text, text, text, integer, integer, boolean, text) to authenticated;
grant execute on function public.admin_adjust_stock(uuid, integer, text) to authenticated;
grant execute on function public.admin_update_order_status(uuid, public.order_status, text) to authenticated;
grant execute on function public.admin_request_refund(uuid) to authenticated;
grant execute on function public.admin_record_refund_request(uuid, text) to authenticated;

grant execute on function public.attach_checkout_session(uuid, text) to service_role;
grant execute on function public.cancel_order_system(uuid, text, text) to service_role;
grant execute on function public.defer_expiry_check(uuid[]) to service_role;
grant execute on function public.is_stripe_event_processed(text) to service_role;
grant execute on function public.apply_stripe_event(text, text, uuid, text, text, integer, text) to service_role;

alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
