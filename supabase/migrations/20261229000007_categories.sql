-- ===========================================================================
-- Product categories.
--
-- A product belongs to at most one category (nullable FK, so products created
-- before this migration and by the unchanged admin_create_product() RPC stay
-- valid). Categories are public catalogue data: anyone may read them, only
-- admins may change them. A category that still has products cannot be
-- deleted (on delete restrict); reassign or clear the products first.
-- ===========================================================================

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 64),
  name text not null check (char_length(name) between 1 and 100),
  description text not null default '' check (char_length(description) <= 1000),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index categories_sort_idx on public.categories (sort_order, name);

alter table public.products
  add column category_id uuid references public.categories (id) on delete restrict;

create index products_category_idx on public.products (category_id);

-- ---------------------------------------------------------------------------
-- Privileges (same model as 20261229000003_rls.sql): start from zero, then
-- grant the minimum. The default-privilege revokes there already cover new
-- tables; the explicit revoke keeps this migration correct on its own.
-- ---------------------------------------------------------------------------
alter table public.categories enable row level security;

revoke all on public.categories from anon, authenticated;
grant select on public.categories to anon, authenticated;
grant insert (slug, name, description, sort_order) on public.categories to authenticated;
grant update (slug, name, description, sort_order) on public.categories to authenticated;
grant delete on public.categories to authenticated;

create policy "categories: anyone reads"
on public.categories for select
to anon, authenticated
using (true);

create policy "categories: admin insert"
on public.categories for insert
to authenticated
with check ((select public.is_admin()));

create policy "categories: admin update"
on public.categories for update
to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "categories: admin delete"
on public.categories for delete
to authenticated
using ((select public.is_admin()));

-- Admins assign a category through the existing "products: admin update"
-- policy; only the column grant is new.
grant update (category_id) on public.products to authenticated;

-- ---------------------------------------------------------------------------
-- Storefront read model: add the category. The return type changes, so the
-- function is dropped and recreated (CREATE OR REPLACE cannot change OUT
-- columns). New columns are appended, so existing callers that read the
-- original columns by name are unaffected.
-- 20261229000005 removed the global default EXECUTE grant, so the recreated
-- function is callable only by the roles granted below.
-- ---------------------------------------------------------------------------
drop function public.get_storefront_products(uuid[]);

create function public.get_storefront_products(p_product_ids uuid[] default null)
returns table (
  id uuid,
  sku text,
  name text,
  description text,
  price_minor integer,
  currency text,
  image_path text,
  available integer,
  category_slug text,
  category_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.sku, p.name, p.description, p.price_minor, p.currency,
         p.image_path, coalesce(i.on_hand, 0), c.slug, c.name
  from public.products p
  left join public.inventory i on i.product_id = p.id
  left join public.categories c on c.id = p.category_id
  where p.active
    and (p_product_ids is null or p.id = any (p_product_ids))
  order by p.created_at desc, p.id;
$$;

revoke execute on function public.get_storefront_products(uuid[]) from public, anon, authenticated;
grant execute on function public.get_storefront_products(uuid[]) to anon, authenticated;
