-- Sample catalogue for local development and the demo deployment.
-- Idempotent: safe to run more than once. Ids are fixed so docs and tests can refer to them.
-- Prices are in minor units (pence). Users are created separately by `npm run seed:users`.
--
-- Demo cases:
--   NOTEBOOK-A5-DOT   0 in stock      -> shown as sold out, cannot be added to the cart
--   PRINT-LTD-001     1 in stock      -> two simultaneous checkouts: exactly one reservation succeeds
--   STICKER-PACK-V1   inactive        -> hidden from the storefront, visible to admins

insert into public.products (id, sku, name, description, price_minor, currency, active)
values
  ('00000000-0000-4000-8000-000000000001', 'TEE-CLASSIC-BLK', 'Classic T-shirt (Black)',
   'Heavyweight organic cotton T-shirt with a relaxed fit.', 1800, 'gbp', true),
  ('00000000-0000-4000-8000-000000000002', 'MUG-CERAMIC-WHT', 'Ceramic Mug',
   '350 ml stoneware mug, dishwasher and microwave safe.', 1200, 'gbp', true),
  ('00000000-0000-4000-8000-000000000003', 'HOODIE-ZIP-GRY', 'Zip Hoodie (Grey)',
   'Brushed fleece zip hoodie with front pockets.', 4500, 'gbp', true),
  ('00000000-0000-4000-8000-000000000004', 'CAP-BASEBALL-NVY', 'Baseball Cap (Navy)',
   'Six-panel cotton twill cap with an adjustable strap.', 1500, 'gbp', true),
  ('00000000-0000-4000-8000-000000000005', 'TOTE-CANVAS-NAT', 'Canvas Tote Bag',
   'Natural 12 oz canvas tote with long handles.', 900, 'gbp', true),
  ('00000000-0000-4000-8000-000000000006', 'NOTEBOOK-A5-DOT', 'A5 Dot-Grid Notebook',
   '160 pages of 100 gsm dot-grid paper, lay-flat binding.', 750, 'gbp', true),
  ('00000000-0000-4000-8000-000000000007', 'PRINT-LTD-001', 'Limited Edition Print',
   'Signed A3 giclee print. Only one left.', 2500, 'gbp', true),
  ('00000000-0000-4000-8000-000000000008', 'STICKER-PACK-V1', 'Sticker Pack (Retired)',
   'Discontinued sticker pack, kept for order history.', 300, 'gbp', false)
on conflict (id) do nothing;

insert into public.inventory (product_id, on_hand)
values
  ('00000000-0000-4000-8000-000000000001', 50),
  ('00000000-0000-4000-8000-000000000002', 30),
  ('00000000-0000-4000-8000-000000000003', 20),
  ('00000000-0000-4000-8000-000000000004', 25),
  ('00000000-0000-4000-8000-000000000005', 40),
  ('00000000-0000-4000-8000-000000000006', 0),
  ('00000000-0000-4000-8000-000000000007', 1),
  ('00000000-0000-4000-8000-000000000008', 10)
on conflict (product_id) do nothing;

-- Audit the opening balance once per product (stock_movements.delta must be non-zero).
insert into public.stock_movements (product_id, delta, on_hand_after, reason, reference, note)
select i.product_id, i.on_hand, i.on_hand, 'initial_stock', 'seed', 'Opening stock'
from public.inventory i
where i.product_id between '00000000-0000-4000-8000-000000000001'
                       and '00000000-0000-4000-8000-000000000008'
  and i.on_hand > 0
  and not exists (
    select 1 from public.stock_movements m
    where m.product_id = i.product_id and m.reason = 'initial_stock'
  );
