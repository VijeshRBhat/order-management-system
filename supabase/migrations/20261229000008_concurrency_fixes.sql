-- Concurrency fixes found by load testing and review (additive; replaces two functions).
--
-- 1. apply_stripe_event: lock the order row before inserting into stripe_events,
--    so two Stripe events for the same order cannot deadlock (FK share lock vs
--    later FOR UPDATE).
-- 2. _release_expired_reservations (lazy expiry inside create_order):
--    a. Skip orders that already have a Stripe Checkout session unless they are
--       far past expiry. Their session may have been paid with the webhook still
--       on its way; the cron (which asks Stripe first) and the
--       checkout.session.expired webhook release those. Sessionless orders can
--       never be paid, so they are still released at once.
--    b. Lock every affected inventory row (cart products plus the expired
--       orders' products) in one product-id order before releasing, so lazy
--       release and the cart's own row locks can no longer deadlock.

create or replace function public.apply_stripe_event(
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

  -- Lock the order first. The stripe_events insert below takes a FOR KEY SHARE
  -- lock on the order through its foreign key; taking FOR UPDATE only after it
  -- let two events for the same order (e.g. checkout.session.completed and
  -- payment_intent.succeeded, delivered milliseconds apart) deadlock. Locking
  -- the order before claiming the event id serialises them cleanly.
  if p_order_id is not null then
    perform 1 from public.orders where id = p_order_id for update;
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

create or replace function public._release_expired_reservations(p_user uuid, p_product_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  c_batch constant integer := 50;
  -- Orders with a Checkout session are left to the cron/webhook unless they
  -- expired this long ago (Stripe sessions last 31 minutes).
  c_session_grace constant interval := interval '24 hours';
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
      and (o.stripe_checkout_session_id is null
           or o.reservation_expires_at < now() - c_session_grace)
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

  if coalesce(array_length(v_ids, 1), 0) = 0 then
    return 0;
  end if;

  -- One global lock order for every inventory row this transaction will touch.
  perform 1
  from public.inventory i
  where i.product_id = any (p_product_ids)
     or i.product_id in (select oi.product_id from public.order_items oi where oi.order_id = any (v_ids))
  order by i.product_id
  for update;

  foreach v_id in array v_ids loop
    perform public._transition_order(
      v_id, 'cancelled', 'system', null, 'Reservation expired; released at checkout'
    );
  end loop;

  return array_length(v_ids, 1);
end;
$$;

revoke execute on function public._release_expired_reservations(uuid, uuid[]) from public, anon, authenticated;
