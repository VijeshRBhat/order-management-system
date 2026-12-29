-- ===========================================================================
-- Release expired reservations at checkout time, and record who cancelled.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. Lazy expiry.
--
-- Stripe expires a Checkout session after 31 minutes and its webhook cancels
-- the order; the daily cron is the backstop. An order that never got a
-- session (e.g. create_order called directly through the API) or whose
-- webhook was missed would otherwise keep its stock, and its place in the
-- customer's 3-pending cap, until the cron runs. create_order now first
-- cancels, releasing stock through the normal _transition_order path:
--   (a) the caller's own expired pending orders (before the cap check), and
--   (b) expired pending orders holding any product in this cart.
--
-- Lock order. Every other path locks the order row before inventory rows
-- (_transition_order -> _release_order_stock). This runs before create_order
-- touches inventory, and it locks all target order rows up front, so this
-- transaction never waits for an order row while holding an inventory row.
-- SKIP LOCKED leaves orders another transaction (webhook, cron, admin) is
-- already changing to that transaction. Bounded per call.
--
-- Payment safety. The reservation (35 min) outlives the Stripe session
-- (31 min), so an expired order can no longer be paid. If a completed payment
-- is processed late, apply_stripe_event sees a cancelled order, records a
-- conflict and the app refunds it automatically (unchanged).
-- ---------------------------------------------------------------------------
create function public._release_expired_reservations(p_user uuid, p_product_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_batch constant integer := 50;
  v_ids uuid[];
  v_id uuid;
begin
  select coalesce(array_agg(t.id order by t.id), '{}')
  into v_ids
  from (
    select o.id
    from public.orders o
    where o.status = 'pending_payment'
      and o.reservation_expires_at < now()
      and (
        o.user_id = p_user
        or exists (
          select 1 from public.order_items oi
          where oi.order_id = o.id and oi.product_id = any (p_product_ids)
        )
      )
    order by o.id
    limit c_batch
    for update of o skip locked
  ) as t;

  foreach v_id in array v_ids loop
    perform public._transition_order(
      v_id, 'cancelled', 'system', null, 'Reservation expired; released at checkout'
    );
  end loop;

  return coalesce(array_length(v_ids, 1), 0);
end;
$$;

-- create_order: unchanged except for the lazy-expiry call before the cap
-- check (see 20261229000002 for the full design notes).
create or replace function public.create_order(p_items jsonb)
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

  -- Free stock and cap slots held by reservations that have already expired.
  perform public._release_expired_reservations(
    v_user,
    array(select distinct (e ->> 'product_id')::uuid from jsonb_array_elements(p_items) as e)
  );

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
-- 2. Record who cancelled.
--
-- cancel_order_system is server-only (service_role). The server calls it for
-- the expiry cron and checkout compensation ('system') and, after verifying
-- ownership, for a customer cancelling their own order ('customer', with the
-- customer as actor). Same named parameters as before plus two optional ones,
-- so callers that pass only (p_order_id, p_note[, p_payment_intent_id]) keep
-- working unchanged.
-- ---------------------------------------------------------------------------
drop function public.cancel_order_system(uuid, text, text);

create function public.cancel_order_system(
  p_order_id uuid,
  p_note text,
  p_payment_intent_id text default null,
  p_source public.status_change_source default 'system',
  p_actor uuid default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_source not in ('system', 'customer') then
    raise exception 'invalid_source' using errcode = 'P0001';
  end if;

  if p_payment_intent_id is not null then
    update public.orders
    set stripe_payment_intent_id = p_payment_intent_id
    where id = p_order_id
      and status = 'pending_payment'
      and stripe_payment_intent_id is null;
  end if;

  return public._transition_order(p_order_id, 'cancelled', p_source, p_actor, p_note);
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges. The global default EXECUTE grant is revoked (20261229000005),
-- but revoke explicitly anyway and grant only what each caller needs.
-- create or replace keeps create_order's existing grants; restate them.
-- ---------------------------------------------------------------------------
revoke execute on function public._release_expired_reservations(uuid, uuid[]) from public, anon, authenticated;
revoke execute on function public.create_order(jsonb) from public, anon;
grant execute on function public.create_order(jsonb) to authenticated;
revoke execute on function public.cancel_order_system(uuid, text, text, public.status_change_source, uuid) from public, anon, authenticated;
grant execute on function public.cancel_order_system(uuid, text, text, public.status_change_source, uuid) to service_role;
