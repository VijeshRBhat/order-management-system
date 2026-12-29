-- Sample catalogue for local development and the demo deployment.
-- Idempotent: safe to run more than once. Ids are fixed so docs and tests can refer to them.
-- Prices are in minor units (pence). Users are created separately by `npm run seed:users`.
-- Keep in step with scripts/lib/catalog-data.ts (tests/db/seed.test.ts compares them);
-- live projects are seeded with `npm run seed:catalog` instead.
--
-- Demo cases:
--   NOTEBOOK-A5-DOT   0 in stock      -> shown as sold out, cannot be added to the cart
--   PRINT-LTD-001     1 in stock      -> two simultaneous checkouts: exactly one reservation succeeds
--   STICKER-PACK-V1   inactive        -> hidden from the storefront, visible to admins

insert into public.categories (slug, name, description, sort_order)
values
  ('apparel', 'Apparel', 'Everyday tees, sweats and layers in soft, durable fabrics.', 10),
  ('bags', 'Bags', 'Totes, rucksacks and pouches built to carry the day.', 20),
  ('home-kitchen', 'Home & Kitchen', 'Mugs, candles and small things that make a home.', 30),
  ('stationery', 'Stationery', 'Notebooks, pens and pencils for planning and sketching.', 40),
  ('accessories', 'Accessories', 'Caps, hats and finishing touches for every season.', 50),
  ('prints-art', 'Prints & Art', 'Prints, posters and postcards for your walls and letters.', 60)
on conflict (slug) do nothing;

insert into public.products (id, sku, name, description, price_minor, currency, active, category_id)
select v.id::uuid, v.sku, v.name, v.description, v.price_minor, 'gbp', v.active, c.id
from (values
  ('00000000-0000-4000-8000-000000000001', 'TEE-CLASSIC-BLK', 'Classic T-shirt (Black)',
   'Heavyweight organic cotton T-shirt with a relaxed fit.', 1800, true, 'apparel'),
  ('00000000-0000-4000-8000-000000000002', 'MUG-CERAMIC-WHT', 'Ceramic Mug',
   '350 ml stoneware mug, dishwasher and microwave safe.', 1200, true, 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000003', 'HOODIE-ZIP-GRY', 'Zip Hoodie (Grey)',
   'Brushed fleece zip hoodie with front pockets.', 4500, true, 'apparel'),
  ('00000000-0000-4000-8000-000000000004', 'CAP-BASEBALL-NVY', 'Baseball Cap (Navy)',
   'Six-panel cotton twill cap with an adjustable strap.', 1500, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000005', 'TOTE-CANVAS-NAT', 'Canvas Tote Bag',
   'Natural 12 oz canvas tote with long handles.', 900, true, 'bags'),
  ('00000000-0000-4000-8000-000000000006', 'NOTEBOOK-A5-DOT', 'A5 Dot-Grid Notebook',
   '160 pages of 100 gsm dot-grid paper, lay-flat binding.', 750, true, 'stationery'),
  ('00000000-0000-4000-8000-000000000007', 'PRINT-LTD-001', 'Limited Edition Print',
   'Signed A3 giclee print. Only one left.', 2500, true, 'prints-art'),
  ('00000000-0000-4000-8000-000000000008', 'STICKER-PACK-V1', 'Sticker Pack (Retired)',
   'Discontinued sticker pack, kept for order history.', 300, false, 'stationery'),
  ('00000000-0000-4000-8000-000000000009', 'SOCKS-STRIPE-3PK', 'Striped Knit Socks (3 Pack)',
   'Three pairs of soft wool blend socks in bright stripes, with a reinforced heel and toe. One size fits UK 6-11.', 1600, true, 'apparel'),
  ('00000000-0000-4000-8000-000000000010', 'BACKPACK-DAY-GRY', 'Everyday Backpack (Grey)',
   'Lightweight 25-litre backpack with a padded laptop sleeve, front organiser pocket and side bottle pockets.', 4800, true, 'bags'),
  ('00000000-0000-4000-8000-000000000011', 'PLANTER-TERRA-SM', 'Terracotta Planter (Small)',
   'Unglazed terracotta pot with a drainage hole. 12 cm diameter, ideal for succulents and seedlings.', 1400, true, 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000012', 'BOTTLE-STEEL-750', 'Insulated Steel Bottle (750 ml)',
   'Double-walled stainless steel bottle that keeps drinks cold for 24 hours or hot for 12.', 2200, true, 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000013', 'PENCIL-COL-24', 'Colouring Pencils (24)',
   'Twenty-four cedar colouring pencils with soft, blendable cores, supplied in a desk pot.', 1200, true, 'stationery'),
  ('00000000-0000-4000-8000-000000000014', 'BEANIE-RIB-CHR', 'Ribbed Beanie (Charcoal)',
   'Chunky rib-knit beanie in a soft wool blend, with a turn-up cuff.', 1600, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000015', 'UMBRELLA-CMPT-DRP', 'Compact Umbrella (Raindrop Print)',
   'Folding umbrella with a playful raindrop print and wrist strap. Packs down to 24 cm with its own sleeve.', 1900, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000016', 'POSTER-MTN-A2', 'Mountain Lake Poster (A2)',
   'Photographic landscape print of an alpine lake on 200 gsm matte paper. Supplied rolled, frame not included.', 3000, true, 'prints-art')
) as v (id, sku, name, description, price_minor, active, category_slug)
join public.categories c on c.slug = v.category_slug
on conflict (id) do nothing;

-- Databases seeded before categories existed: file the original products too.
update public.products p
set category_id = c.id
from (values
  ('00000000-0000-4000-8000-000000000001', 'apparel'),
  ('00000000-0000-4000-8000-000000000002', 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000003', 'apparel'),
  ('00000000-0000-4000-8000-000000000004', 'accessories'),
  ('00000000-0000-4000-8000-000000000005', 'bags'),
  ('00000000-0000-4000-8000-000000000006', 'stationery'),
  ('00000000-0000-4000-8000-000000000007', 'prints-art'),
  ('00000000-0000-4000-8000-000000000008', 'stationery'),
  ('00000000-0000-4000-8000-000000000009', 'apparel'),
  ('00000000-0000-4000-8000-000000000010', 'bags'),
  ('00000000-0000-4000-8000-000000000011', 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000012', 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000013', 'stationery'),
  ('00000000-0000-4000-8000-000000000014', 'accessories'),
  ('00000000-0000-4000-8000-000000000015', 'accessories'),
  ('00000000-0000-4000-8000-000000000016', 'prints-art')
) as v (id, category_slug)
join public.categories c on c.slug = v.category_slug
where p.id = v.id::uuid and p.category_id is null;

insert into public.inventory (product_id, on_hand)
values
  ('00000000-0000-4000-8000-000000000001', 50),
  ('00000000-0000-4000-8000-000000000002', 30),
  ('00000000-0000-4000-8000-000000000003', 20),
  ('00000000-0000-4000-8000-000000000004', 25),
  ('00000000-0000-4000-8000-000000000005', 40),
  ('00000000-0000-4000-8000-000000000006', 0),
  ('00000000-0000-4000-8000-000000000007', 1),
  ('00000000-0000-4000-8000-000000000008', 10),
  ('00000000-0000-4000-8000-000000000009', 60),
  ('00000000-0000-4000-8000-000000000010', 12),
  ('00000000-0000-4000-8000-000000000011', 28),
  ('00000000-0000-4000-8000-000000000012', 40),
  ('00000000-0000-4000-8000-000000000013', 45),
  ('00000000-0000-4000-8000-000000000014', 30),
  ('00000000-0000-4000-8000-000000000015', 22),
  ('00000000-0000-4000-8000-000000000016', 16)
on conflict (product_id) do nothing;

-- Audit the opening balance once per product (stock_movements.delta must be non-zero).
insert into public.stock_movements (product_id, delta, on_hand_after, reason, reference, note)
select i.product_id, i.on_hand, i.on_hand, 'initial_stock', 'seed', 'Opening stock'
from public.inventory i
where i.product_id between '00000000-0000-4000-8000-000000000001'
                       and '00000000-0000-4000-8000-000000000016'
  and i.on_hand > 0
  and not exists (
    select 1 from public.stock_movements m
    where m.product_id = i.product_id and m.reason = 'initial_stock'
  );
