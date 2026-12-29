-- ===========================================================================
-- Hardening after review.
-- ===========================================================================

-- 1. Functions created by later migrations must not be callable by everyone.
--    Postgres grants EXECUTE to PUBLIC on every new function through a
--    *global* default privilege. The per-schema
--    `alter default privileges in schema public revoke … from public` in
--    20261229000002 cannot remove a global default, so it had no effect for
--    PUBLIC (the existing functions are safe only because that migration also
--    revokes them explicitly). Remove the global default itself, so a new
--    function is callable only by the roles a migration grants it to.
alter default privileges revoke execute on functions from public;

-- 2. Keep profiles.email in step with auth.users when a user changes their
--    email (Supabase applies the change once the new address is confirmed).
--    orders.customer_email deliberately stays a snapshot of the email used at
--    checkout.
create function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

revoke execute on function public.handle_user_email_change() from public, anon, authenticated;

create trigger on_auth_user_email_changed
after update of email on auth.users
for each row
when (new.email is distinct from old.email and new.email is not null)
execute function public.handle_user_email_change();
