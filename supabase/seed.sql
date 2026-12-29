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
  ('prints-art', 'Prints & Art', 'Prints, posters and postcards for your walls and letters.', 60),
  ('sports-outdoors', 'Sports & Outdoors', 'Kit for training, games and getting outside.', 70),
  ('electronics', 'Electronics', 'Headphones, speakers and desk tech for everyday use.', 80)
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
   'Photographic landscape print of an alpine lake on 200 gsm matte paper. Supplied rolled, frame not included.', 3000, true, 'prints-art'),
  ('00000000-0000-4000-8000-000000000017', 'JACKET-DENIM-MID', 'Light-Wash Denim Jacket',
   'Classic button-front jacket in light-wash cotton denim with two chest flap pockets. A layer that works year-round.', 5499, true, 'apparel'),
  ('00000000-0000-4000-8000-000000000018', 'JUMPER-NORDIC-KNIT', 'Nordic Pattern Half-Zip Jumper',
   'Navy knitted jumper with a cream, blue and red Nordic star yoke and a short zip neck. Warm enough for cold days outdoors.', 7900, true, 'apparel'),
  ('00000000-0000-4000-8000-000000000019', 'POLO-PIQUE-NVY', 'Navy Piqué Polo Shirt',
   'Short-sleeve polo in soft navy cotton piqué with a two-button placket and ribbed collar.', 2499, true, 'apparel'),
  ('00000000-0000-4000-8000-000000000029', 'BAG-MSGR-RED', 'Red Floral Canvas Messenger Bag',
   'Cream cotton canvas messenger bag with a bold red floral print, fold-over flap and adjustable shoulder strap.', 3499, true, 'bags'),
  ('00000000-0000-4000-8000-000000000030', 'BRIEFCASE-ALU', 'Aluminium Hard-Shell Case',
   'Silver aluminium-framed carry case with textured panels, reinforced corners and two locking latches.', 4999, true, 'bags'),
  ('00000000-0000-4000-8000-000000000031', 'BRIEFCASE-LEATHER', 'Brown Leather Frame Briefcase',
   'Vintage-style brown leather briefcase with a wide-opening metal frame, top handle and key lock.', 8999, true, 'bags'),
  ('00000000-0000-4000-8000-000000000032', 'RUCKSACK-ZIP-STONE', 'Stone Grey Canvas Zip Pack',
   'Minimal stone-grey canvas bag with a zip top, leather carry handle and clip points for a shoulder strap.', 6499, true, 'bags'),
  ('00000000-0000-4000-8000-000000000033', 'SUITCASE-CARD-BRN', 'Vintage Brown Pressed-Card Suitcase',
   'Retro brown suitcase made from pressed card with a carry handle and clasp fastenings, ideal for display or light storage.', 3999, true, 'bags'),
  ('00000000-0000-4000-8000-000000000039', 'WALLET-LTHR-BRN', 'Tan Leather Trifold Wallet',
   'A compact trifold wallet in soft tan leather with contrast stitching and a snap-button coin pocket.', 2999, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000040', 'WATCH-WRIST-SLV', 'Minimalist Steel Mesh Wristwatch',
   'A brushed stainless-steel quartz watch with a two-tone dial and an adjustable mesh strap.', 7499, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000041', 'SUNGLASS-AVTR-BLU', 'Aviator Sunglasses, Blue Mirror',
   'Lightweight metal-frame aviator sunglasses with blue mirrored lenses.', 2499, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000042', 'BELT-LTHR-BLK', 'Black Grained Leather Belt',
   'A full-grain black leather belt with a pebbled texture, stitched edges and a polished steel roller buckle.', 3499, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000043', 'BOWTIE-COTTON-YLW', 'Yellow Floral Cotton Bow Tie',
   'A self-tie bow tie in bright yellow cotton with a bold multicoloured floral print.', 1899, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000044', 'SCARF-PRINT-MIX', 'Paisley Cotton Bandana',
   'A classic square cotton bandana with a paisley print, available in several colours.', 899, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000045', 'CUFFLINK-ONYX-SLV', 'Onyx and Silver Cufflinks',
   'A pair of oval cufflinks with black onyx inlays set in brushed silver, with swivel backs.', 4499, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000046', 'HAT-BUCKET-01', 'Floral Corduroy Bucket Hat',
   'A soft fine-wale corduroy bucket hat in a paisley floral print with an adjustable drawcord.', 1999, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000047', 'HAIRCLIP-SET-MIX', 'Assorted Hair Clip Set',
   'A mixed set of six hair clips, including barrettes, snap clips and a claw clip, in assorted finishes.', 799, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000048', 'GLOVES-LTHR-MIX', 'Leather Dress Gloves',
   'Unlined soft leather gloves with a slim fit, offered in a range of colours.', 3999, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000049', 'KEYRING-LTHR-WVN', 'Leather and Woven Fabric Keyring',
   'A tan suede-leather keyring with a stitched edge and a green-and-white woven fabric inset, on a steel split ring.', 699, true, 'accessories'),
  ('00000000-0000-4000-8000-000000000051', 'FRENCH-PRESS-GLS', 'Glass & Chrome French Press',
   'A borosilicate glass cafetiere in a polished chrome frame with a stainless mesh plunger. Makes around four cups.', 2499, true, 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000052', 'BOARD-ENDGRAIN-WD', 'End-Grain Wooden Chopping Board',
   'A chunky end-grain board made from mixed hardwood strips, with a juice groove around the edge.', 3999, true, 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000053', 'KETTLE-ELEC-17L', 'Glass Electric Kettle, White',
   'A cordless electric kettle with a tinted glass body and white base. Water level markings on the side.', 2999, true, 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000054', 'CUSHION-VELVET-BLK', 'Embroidered Velvet Cushion, Black',
   'A square black crushed-velvet cushion with an Art Nouveau-style embroidered motif in silver and teal.', 2499, true, 'home-kitchen'),
  ('00000000-0000-4000-8000-000000000065', 'PEN-FOUNTAIN-GRN', 'Dark Green Fountain Pen',
   'Glossy dark green fountain pen with a hooded fine nib and a brushed steel cap. Takes standard ink cartridges.', 2499, true, 'stationery'),
  ('00000000-0000-4000-8000-000000000066', 'PAINT-WATERCOL-12', 'Watercolour Half-Pan Set (12)',
   'Twelve half-pan watercolours in a white fold-out palette with three mixing wells and a travel brush.', 2299, true, 'stationery'),
  ('00000000-0000-4000-8000-000000000067', 'SKETCHBOOK-A5-WHT', 'Plain White Sketchbook A5',
   'Softcover A5 sketchbook with a plain white cover and blank cream pages for pencil and pen.', 899, true, 'stationery'),
  ('00000000-0000-4000-8000-000000000068', 'JOURNAL-PLAIN-3PK', 'Plain Journal Stack (3 pack)',
   'Three softcover blank journals in white, burgundy and orange covers. Good for notes, lists and sketches.', 1499, true, 'stationery'),
  ('00000000-0000-4000-8000-000000000069', 'ENVELOPE-SET-20', 'Sand & Shell Print Envelopes (20)',
   'Pack of 20 DL envelopes printed with a pale sand, driftwood and seashell photo pattern.', 699, true, 'stationery'),
  ('00000000-0000-4000-8000-000000000070', 'PAD-WATERCOL-A4', 'Spiral Watercolour Pad A4',
   'Wire-bound A4 pad of heavyweight white paper that takes watercolour and gouache washes.', 1199, true, 'stationery'),
  ('00000000-0000-4000-8000-000000000071', 'PRINT-WILD-A3', 'Mountain Wilderness Photo Print A3',
   'A3 photographic print of misty forested mountains at golden hour, with a lone hiker on a rocky summit.', 2499, true, 'prints-art'),
  ('00000000-0000-4000-8000-000000000072', 'PRINT-LAKE-WINTER', 'Frosted Tree Winter Photo Print A3',
   'A3 photographic print of a frost-covered tree in morning fog above a curving ski trail in fresh snow.', 2499, true, 'prints-art'),
  ('00000000-0000-4000-8000-000000000073', 'PRINT-NYHAVN-A3', 'Harbour Sunset Photo Print A3',
   'A3 photographic print of a colourful canal-side harbour at sunset, with moored wooden boats reflected in still water.', 2799, true, 'prints-art'),
  ('00000000-0000-4000-8000-000000000074', 'PRINT-RIVER-NIGHT', 'Old Town by Night Photo Print A3',
   'A3 photographic print of an old town''s domes and hilltop fortress lit up at night, reflected in the river below.', 2799, true, 'prints-art'),
  ('00000000-0000-4000-8000-000000000077', 'YOGA-MAT-BLU', 'Ribbed Yoga Mat, Blue',
   'A lightweight foam exercise mat with a ribbed, grippy surface. Rolls up for easy carrying to class or the park.', 1899, true, 'sports-outdoors'),
  ('00000000-0000-4000-8000-000000000078', 'DUMBBELL-CHROME', 'Adjustable Chrome Dumbbell Pair',
   'Two chrome-plated dumbbells with knurled handles, removable plates and spin-lock collars for adjusting the weight.', 5499, true, 'sports-outdoors'),
  ('00000000-0000-4000-8000-000000000079', 'FOOTBALL-LEATHER', 'Vintage-Style Leather Football',
   'A brown leather panelled football with traditional laced seam. A characterful piece for display or a casual kickabout.', 3499, true, 'sports-outdoors'),
  ('00000000-0000-4000-8000-000000000080', 'SLEEPBAG-COMPACT', 'Compact Sleeping Bag, Black',
   'A lightweight sleeping bag that packs into a small compression sack with adjustable straps, ideal for backpacking.', 3999, true, 'sports-outdoors'),
  ('00000000-0000-4000-8000-000000000081', 'BOOTS-HIKE-BRN', 'Leather Hiking Boots, Brown',
   'Mid-height leather walking boots with padded collars, metal lace hooks and a chunky rubber tread for rough trails.', 8999, true, 'sports-outdoors'),
  ('00000000-0000-4000-8000-000000000089', 'HEADPHONES-OVR-BLK', 'Patterned On-Ear Headphones',
   'Wired on-ear headphones with a grey and black printed finish, padded black ear cushions and a slim steel headband. Plugs into any standard 3.5 mm headphone socket.', 3499, true, 'electronics'),
  ('00000000-0000-4000-8000-000000000090', 'EARBUDS-WIRED-WHT', 'White Wired Earbuds',
   'Lightweight white earbuds with mesh-covered drivers and a tangle-resistant cable. A simple everyday pair for music and calls.', 1299, true, 'electronics'),
  ('00000000-0000-4000-8000-000000000091', 'KEYBOARD-MECH-60', 'Retro Round-Key Mechanical Keyboard',
   'Compact wired mechanical keyboard with typewriter-style round keycaps in black and white and colourful backlighting. Tactile switches for a satisfying typing feel.', 5999, true, 'electronics'),
  ('00000000-0000-4000-8000-000000000092', 'MOUSE-WRLS-WHT', 'White Wireless Mouse',
   'Compact wireless mouse in white and light grey with a smooth scroll wheel. Comfortable for left or right hand and easy to slip into a laptop bag.', 1799, true, 'electronics'),
  ('00000000-0000-4000-8000-000000000093', 'SPEAKER-BT-WOOD', 'Wood-Effect Bluetooth Speaker',
   'Bar-shaped Bluetooth speaker with a reddish wood-effect cabinet and four front-facing drivers. Sits neatly on a shelf or desk.', 4499, true, 'electronics'),
  ('00000000-0000-4000-8000-000000000075', 'PRINT-AGAPANTHUS', 'Agapanthus Bloom Botanical Print A3',
   'A3 botanical photographic print of a round agapanthus flower head in close-up detail.', 2299, true, 'prints-art')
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
  ('00000000-0000-4000-8000-000000000016', 16),
  ('00000000-0000-4000-8000-000000000017', 18),
  ('00000000-0000-4000-8000-000000000018', 2),
  ('00000000-0000-4000-8000-000000000019', 35),
  ('00000000-0000-4000-8000-000000000029', 18),
  ('00000000-0000-4000-8000-000000000030', 12),
  ('00000000-0000-4000-8000-000000000031', 2),
  ('00000000-0000-4000-8000-000000000032', 20),
  ('00000000-0000-4000-8000-000000000033', 8),
  ('00000000-0000-4000-8000-000000000039', 25),
  ('00000000-0000-4000-8000-000000000040', 12),
  ('00000000-0000-4000-8000-000000000041', 30),
  ('00000000-0000-4000-8000-000000000042', 20),
  ('00000000-0000-4000-8000-000000000043', 18),
  ('00000000-0000-4000-8000-000000000044', 60),
  ('00000000-0000-4000-8000-000000000045', 2),
  ('00000000-0000-4000-8000-000000000046', 22),
  ('00000000-0000-4000-8000-000000000047', 45),
  ('00000000-0000-4000-8000-000000000048', 15),
  ('00000000-0000-4000-8000-000000000049', 40),
  ('00000000-0000-4000-8000-000000000051', 24),
  ('00000000-0000-4000-8000-000000000052', 15),
  ('00000000-0000-4000-8000-000000000053', 2),
  ('00000000-0000-4000-8000-000000000054', 18),
  ('00000000-0000-4000-8000-000000000065', 18),
  ('00000000-0000-4000-8000-000000000066', 24),
  ('00000000-0000-4000-8000-000000000067', 40),
  ('00000000-0000-4000-8000-000000000068', 30),
  ('00000000-0000-4000-8000-000000000069', 2),
  ('00000000-0000-4000-8000-000000000070', 35),
  ('00000000-0000-4000-8000-000000000071', 20),
  ('00000000-0000-4000-8000-000000000072', 15),
  ('00000000-0000-4000-8000-000000000073', 22),
  ('00000000-0000-4000-8000-000000000074', 12),
  ('00000000-0000-4000-8000-000000000077', 30),
  ('00000000-0000-4000-8000-000000000078', 12),
  ('00000000-0000-4000-8000-000000000079', 2),
  ('00000000-0000-4000-8000-000000000080', 18),
  ('00000000-0000-4000-8000-000000000081', 15),
  ('00000000-0000-4000-8000-000000000089', 18),
  ('00000000-0000-4000-8000-000000000090', 45),
  ('00000000-0000-4000-8000-000000000091', 2),
  ('00000000-0000-4000-8000-000000000092', 30),
  ('00000000-0000-4000-8000-000000000093', 12),
  ('00000000-0000-4000-8000-000000000075', 26)
on conflict (product_id) do nothing;

-- Audit the opening balance once per product (stock_movements.delta must be non-zero).
insert into public.stock_movements (product_id, delta, on_hand_after, reason, reference, note)
select i.product_id, i.on_hand, i.on_hand, 'initial_stock', 'seed', 'Opening stock'
from public.inventory i
where i.product_id between '00000000-0000-4000-8000-000000000001'
                       and '00000000-0000-4000-8000-000000000075'
  and i.on_hand > 0
  and not exists (
    select 1 from public.stock_movements m
    where m.product_id = i.product_id and m.reason = 'initial_stock'
  );
