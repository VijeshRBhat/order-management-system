/**
 * The demo catalogue: categories and products. scripts/seed-catalog.ts applies
 * it to a live project; supabase/seed.sql holds the same data for local
 * databases (tests/db/seed.test.ts checks the two agree).
 *
 * Product ids are fixed so docs, tests and image paths can refer to them.
 * Prices are in pence (GBP). `stock` is the opening balance, used only when a
 * product is first created.
 */

export interface CatalogCategory {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface CatalogProduct {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceMinor: number;
  stock: number;
  active: boolean;
  category: string;
}

export const CATEGORIES: readonly CatalogCategory[] = [
  { slug: "apparel", name: "Apparel", description: "Everyday tees, sweats and layers in soft, durable fabrics.", sortOrder: 10 },
  { slug: "bags", name: "Bags", description: "Totes, rucksacks and pouches built to carry the day.", sortOrder: 20 },
  { slug: "home-kitchen", name: "Home & Kitchen", description: "Mugs, candles and small things that make a home.", sortOrder: 30 },
  { slug: "stationery", name: "Stationery", description: "Notebooks, pens and pencils for planning and sketching.", sortOrder: 40 },
  { slug: "accessories", name: "Accessories", description: "Caps, hats and finishing touches for every season.", sortOrder: 50 },
  { slug: "prints-art", name: "Prints & Art", description: "Prints, posters and postcards for your walls and letters.", sortOrder: 60 },
  { slug: "sports-outdoors", name: "Sports & Outdoors", description: "Kit for training, games and getting outside.", sortOrder: 70 },
  { slug: "electronics", name: "Electronics", description: "Headphones, speakers and desk tech for everyday use.", sortOrder: 80 },
];

const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const PRODUCTS: readonly CatalogProduct[] = [
  // The original eight (ids 1-8). Their details are never changed by seed-catalog.
  { id: id(1), sku: "TEE-CLASSIC-BLK", name: "Classic T-shirt (Black)", description: "Heavyweight organic cotton T-shirt with a relaxed fit.", priceMinor: 1800, stock: 50, active: true, category: "apparel" },
  { id: id(2), sku: "MUG-CERAMIC-WHT", name: "Ceramic Mug", description: "350 ml stoneware mug, dishwasher and microwave safe.", priceMinor: 1200, stock: 30, active: true, category: "home-kitchen" },
  { id: id(3), sku: "HOODIE-ZIP-GRY", name: "Zip Hoodie (Grey)", description: "Brushed fleece zip hoodie with front pockets.", priceMinor: 4500, stock: 20, active: true, category: "apparel" },
  { id: id(4), sku: "CAP-BASEBALL-NVY", name: "Baseball Cap (Navy)", description: "Six-panel cotton twill cap with an adjustable strap.", priceMinor: 1500, stock: 25, active: true, category: "accessories" },
  { id: id(5), sku: "TOTE-CANVAS-NAT", name: "Canvas Tote Bag", description: "Natural 12 oz canvas tote with long handles.", priceMinor: 900, stock: 40, active: true, category: "bags" },
  { id: id(6), sku: "NOTEBOOK-A5-DOT", name: "A5 Dot-Grid Notebook", description: "160 pages of 100 gsm dot-grid paper, lay-flat binding.", priceMinor: 750, stock: 0, active: true, category: "stationery" },
  { id: id(7), sku: "PRINT-LTD-001", name: "Limited Edition Print", description: "Signed A3 giclee print. Only one left.", priceMinor: 2500, stock: 1, active: true, category: "prints-art" },
  { id: id(8), sku: "STICKER-PACK-V1", name: "Sticker Pack (Retired)", description: "Discontinued sticker pack, kept for order history.", priceMinor: 300, stock: 10, active: false, category: "stationery" },

  // Catalogue expansion (ids 9-16).
  { id: id(9), sku: "SOCKS-STRIPE-3PK", name: "Striped Knit Socks (3 Pack)", description: "Three pairs of soft wool blend socks in bright stripes, with a reinforced heel and toe. One size fits UK 6-11.", priceMinor: 1600, stock: 60, active: true, category: "apparel" },
  { id: id(10), sku: "BACKPACK-DAY-GRY", name: "Everyday Backpack (Grey)", description: "Lightweight 25-litre backpack with a padded laptop sleeve, front organiser pocket and side bottle pockets.", priceMinor: 4800, stock: 12, active: true, category: "bags" },
  { id: id(11), sku: "PLANTER-TERRA-SM", name: "Terracotta Planter (Small)", description: "Unglazed terracotta pot with a drainage hole. 12 cm diameter, ideal for succulents and seedlings.", priceMinor: 1400, stock: 28, active: true, category: "home-kitchen" },
  { id: id(12), sku: "BOTTLE-STEEL-750", name: "Insulated Steel Bottle (750 ml)", description: "Double-walled stainless steel bottle that keeps drinks cold for 24 hours or hot for 12.", priceMinor: 2200, stock: 40, active: true, category: "home-kitchen" },
  { id: id(13), sku: "PENCIL-COL-24", name: "Colouring Pencils (24)", description: "Twenty-four cedar colouring pencils with soft, blendable cores, supplied in a desk pot.", priceMinor: 1200, stock: 45, active: true, category: "stationery" },
  { id: id(14), sku: "BEANIE-RIB-CHR", name: "Ribbed Beanie (Charcoal)", description: "Chunky rib-knit beanie in a soft wool blend, with a turn-up cuff.", priceMinor: 1600, stock: 30, active: true, category: "accessories" },
  { id: id(15), sku: "UMBRELLA-CMPT-DRP", name: "Compact Umbrella (Raindrop Print)", description: "Folding umbrella with a playful raindrop print and wrist strap. Packs down to 24 cm with its own sleeve.", priceMinor: 1900, stock: 22, active: true, category: "accessories" },
  { id: id(16), sku: "POSTER-MTN-A2", name: "Mountain Lake Poster (A2)", description: "Photographic landscape print of an alpine lake on 200 gsm matte paper. Supplied rolled, frame not included.", priceMinor: 3000, stock: 16, active: true, category: "prints-art" },

  // Catalogue expansion (ids 17+), photos from Wikimedia Commons.
  { id: id(17), sku: "JACKET-DENIM-MID", name: "Light-Wash Denim Jacket", description: "Classic button-front jacket in light-wash cotton denim with two chest flap pockets. A layer that works year-round.", priceMinor: 5499, stock: 18, active: true, category: "apparel" },
  { id: id(18), sku: "JUMPER-NORDIC-KNIT", name: "Nordic Pattern Half-Zip Jumper", description: "Navy knitted jumper with a cream, blue and red Nordic star yoke and a short zip neck. Warm enough for cold days outdoors.", priceMinor: 7900, stock: 2, active: true, category: "apparel" },
  { id: id(19), sku: "POLO-PIQUE-NVY", name: "Navy Piqué Polo Shirt", description: "Short-sleeve polo in soft navy cotton piqué with a two-button placket and ribbed collar.", priceMinor: 2499, stock: 35, active: true, category: "apparel" },
  { id: id(29), sku: "BAG-MSGR-RED", name: "Red Floral Canvas Messenger Bag", description: "Cream cotton canvas messenger bag with a bold red floral print, fold-over flap and adjustable shoulder strap.", priceMinor: 3499, stock: 18, active: true, category: "bags" },
  { id: id(30), sku: "BRIEFCASE-ALU", name: "Aluminium Hard-Shell Case", description: "Silver aluminium-framed carry case with textured panels, reinforced corners and two locking latches.", priceMinor: 4999, stock: 12, active: true, category: "bags" },
  { id: id(31), sku: "BRIEFCASE-LEATHER", name: "Brown Leather Frame Briefcase", description: "Vintage-style brown leather briefcase with a wide-opening metal frame, top handle and key lock.", priceMinor: 8999, stock: 2, active: true, category: "bags" },
  { id: id(32), sku: "RUCKSACK-ZIP-STONE", name: "Stone Grey Canvas Zip Pack", description: "Minimal stone-grey canvas bag with a zip top, leather carry handle and clip points for a shoulder strap.", priceMinor: 6499, stock: 20, active: true, category: "bags" },
  { id: id(33), sku: "SUITCASE-CARD-BRN", name: "Vintage Brown Pressed-Card Suitcase", description: "Retro brown suitcase made from pressed card with a carry handle and clasp fastenings, ideal for display or light storage.", priceMinor: 3999, stock: 8, active: true, category: "bags" },
  { id: id(39), sku: "WALLET-LTHR-BRN", name: "Tan Leather Trifold Wallet", description: "A compact trifold wallet in soft tan leather with contrast stitching and a snap-button coin pocket.", priceMinor: 2999, stock: 25, active: true, category: "accessories" },
  { id: id(40), sku: "WATCH-WRIST-SLV", name: "Minimalist Steel Mesh Wristwatch", description: "A brushed stainless-steel quartz watch with a two-tone dial and an adjustable mesh strap.", priceMinor: 7499, stock: 12, active: true, category: "accessories" },
  { id: id(41), sku: "SUNGLASS-AVTR-BLU", name: "Aviator Sunglasses, Blue Mirror", description: "Lightweight metal-frame aviator sunglasses with blue mirrored lenses.", priceMinor: 2499, stock: 30, active: true, category: "accessories" },
  { id: id(42), sku: "BELT-LTHR-BLK", name: "Black Grained Leather Belt", description: "A full-grain black leather belt with a pebbled texture, stitched edges and a polished steel roller buckle.", priceMinor: 3499, stock: 20, active: true, category: "accessories" },
  { id: id(43), sku: "BOWTIE-COTTON-YLW", name: "Yellow Floral Cotton Bow Tie", description: "A self-tie bow tie in bright yellow cotton with a bold multicoloured floral print.", priceMinor: 1899, stock: 18, active: true, category: "accessories" },
  { id: id(44), sku: "SCARF-PRINT-MIX", name: "Paisley Cotton Bandana", description: "A classic square cotton bandana with a paisley print, available in several colours.", priceMinor: 899, stock: 60, active: true, category: "accessories" },
  { id: id(45), sku: "CUFFLINK-ONYX-SLV", name: "Onyx and Silver Cufflinks", description: "A pair of oval cufflinks with black onyx inlays set in brushed silver, with swivel backs.", priceMinor: 4499, stock: 2, active: true, category: "accessories" },
  { id: id(46), sku: "HAT-BUCKET-01", name: "Floral Corduroy Bucket Hat", description: "A soft fine-wale corduroy bucket hat in a paisley floral print with an adjustable drawcord.", priceMinor: 1999, stock: 22, active: true, category: "accessories" },
  { id: id(47), sku: "HAIRCLIP-SET-MIX", name: "Assorted Hair Clip Set", description: "A mixed set of six hair clips, including barrettes, snap clips and a claw clip, in assorted finishes.", priceMinor: 799, stock: 45, active: true, category: "accessories" },
  { id: id(48), sku: "GLOVES-LTHR-MIX", name: "Leather Dress Gloves", description: "Unlined soft leather gloves with a slim fit, offered in a range of colours.", priceMinor: 3999, stock: 15, active: true, category: "accessories" },
  { id: id(49), sku: "KEYRING-LTHR-WVN", name: "Leather and Woven Fabric Keyring", description: "A tan suede-leather keyring with a stitched edge and a green-and-white woven fabric inset, on a steel split ring.", priceMinor: 699, stock: 40, active: true, category: "accessories" },
  { id: id(51), sku: "FRENCH-PRESS-GLS", name: "Glass & Chrome French Press", description: "A borosilicate glass cafetiere in a polished chrome frame with a stainless mesh plunger. Makes around four cups.", priceMinor: 2499, stock: 24, active: true, category: "home-kitchen" },
  { id: id(52), sku: "BOARD-ENDGRAIN-WD", name: "End-Grain Wooden Chopping Board", description: "A chunky end-grain board made from mixed hardwood strips, with a juice groove around the edge.", priceMinor: 3999, stock: 15, active: true, category: "home-kitchen" },
  { id: id(53), sku: "KETTLE-ELEC-17L", name: "Glass Electric Kettle, White", description: "A cordless electric kettle with a tinted glass body and white base. Water level markings on the side.", priceMinor: 2999, stock: 2, active: true, category: "home-kitchen" },
  { id: id(54), sku: "CUSHION-VELVET-BLK", name: "Embroidered Velvet Cushion, Black", description: "A square black crushed-velvet cushion with an Art Nouveau-style embroidered motif in silver and teal.", priceMinor: 2499, stock: 18, active: true, category: "home-kitchen" },
  { id: id(65), sku: "PEN-FOUNTAIN-GRN", name: "Dark Green Fountain Pen", description: "Glossy dark green fountain pen with a hooded fine nib and a brushed steel cap. Takes standard ink cartridges.", priceMinor: 2499, stock: 18, active: true, category: "stationery" },
  { id: id(66), sku: "PAINT-WATERCOL-12", name: "Watercolour Half-Pan Set (12)", description: "Twelve half-pan watercolours in a white fold-out palette with three mixing wells and a travel brush.", priceMinor: 2299, stock: 24, active: true, category: "stationery" },
  { id: id(67), sku: "SKETCHBOOK-A5-WHT", name: "Plain White Sketchbook A5", description: "Softcover A5 sketchbook with a plain white cover and blank cream pages for pencil and pen.", priceMinor: 899, stock: 40, active: true, category: "stationery" },
  { id: id(68), sku: "JOURNAL-PLAIN-3PK", name: "Plain Journal Stack (3 pack)", description: "Three softcover blank journals in white, burgundy and orange covers. Good for notes, lists and sketches.", priceMinor: 1499, stock: 30, active: true, category: "stationery" },
  { id: id(69), sku: "ENVELOPE-SET-20", name: "Sand & Shell Print Envelopes (20)", description: "Pack of 20 DL envelopes printed with a pale sand, driftwood and seashell photo pattern.", priceMinor: 699, stock: 2, active: true, category: "stationery" },
  { id: id(70), sku: "PAD-WATERCOL-A4", name: "Spiral Watercolour Pad A4", description: "Wire-bound A4 pad of heavyweight white paper that takes watercolour and gouache washes.", priceMinor: 1199, stock: 35, active: true, category: "stationery" },
  { id: id(71), sku: "PRINT-WILD-A3", name: "Mountain Wilderness Photo Print A3", description: "A3 photographic print of misty forested mountains at golden hour, with a lone hiker on a rocky summit.", priceMinor: 2499, stock: 20, active: true, category: "prints-art" },
  { id: id(72), sku: "PRINT-LAKE-WINTER", name: "Frosted Tree Winter Photo Print A3", description: "A3 photographic print of a frost-covered tree in morning fog above a curving ski trail in fresh snow.", priceMinor: 2499, stock: 15, active: true, category: "prints-art" },
  { id: id(73), sku: "PRINT-NYHAVN-A3", name: "Harbour Sunset Photo Print A3", description: "A3 photographic print of a colourful canal-side harbour at sunset, with moored wooden boats reflected in still water.", priceMinor: 2799, stock: 22, active: true, category: "prints-art" },
  { id: id(74), sku: "PRINT-RIVER-NIGHT", name: "Old Town by Night Photo Print A3", description: "A3 photographic print of an old town's domes and hilltop fortress lit up at night, reflected in the river below.", priceMinor: 2799, stock: 12, active: true, category: "prints-art" },
  { id: id(77), sku: "YOGA-MAT-BLU", name: "Ribbed Yoga Mat, Blue", description: "A lightweight foam exercise mat with a ribbed, grippy surface. Rolls up for easy carrying to class or the park.", priceMinor: 1899, stock: 30, active: true, category: "sports-outdoors" },
  { id: id(78), sku: "DUMBBELL-CHROME", name: "Adjustable Chrome Dumbbell Pair", description: "Two chrome-plated dumbbells with knurled handles, removable plates and spin-lock collars for adjusting the weight.", priceMinor: 5499, stock: 12, active: true, category: "sports-outdoors" },
  { id: id(79), sku: "FOOTBALL-LEATHER", name: "Vintage-Style Leather Football", description: "A brown leather panelled football with traditional laced seam. A characterful piece for display or a casual kickabout.", priceMinor: 3499, stock: 2, active: true, category: "sports-outdoors" },
  { id: id(80), sku: "SLEEPBAG-COMPACT", name: "Compact Sleeping Bag, Black", description: "A lightweight sleeping bag that packs into a small compression sack with adjustable straps, ideal for backpacking.", priceMinor: 3999, stock: 18, active: true, category: "sports-outdoors" },
  { id: id(81), sku: "BOOTS-HIKE-BRN", name: "Leather Hiking Boots, Brown", description: "Mid-height leather walking boots with padded collars, metal lace hooks and a chunky rubber tread for rough trails.", priceMinor: 8999, stock: 15, active: true, category: "sports-outdoors" },
  { id: id(89), sku: "HEADPHONES-OVR-BLK", name: "Patterned On-Ear Headphones", description: "Wired on-ear headphones with a grey and black printed finish, padded black ear cushions and a slim steel headband. Plugs into any standard 3.5 mm headphone socket.", priceMinor: 3499, stock: 18, active: true, category: "electronics" },
  { id: id(90), sku: "EARBUDS-WIRED-WHT", name: "White Wired Earbuds", description: "Lightweight white earbuds with mesh-covered drivers and a tangle-resistant cable. A simple everyday pair for music and calls.", priceMinor: 1299, stock: 45, active: true, category: "electronics" },
  { id: id(91), sku: "KEYBOARD-MECH-60", name: "Retro Round-Key Mechanical Keyboard", description: "Compact wired mechanical keyboard with typewriter-style round keycaps in black and white and colourful backlighting. Tactile switches for a satisfying typing feel.", priceMinor: 5999, stock: 2, active: true, category: "electronics" },
  { id: id(92), sku: "MOUSE-WRLS-WHT", name: "White Wireless Mouse", description: "Compact wireless mouse in white and light grey with a smooth scroll wheel. Comfortable for left or right hand and easy to slip into a laptop bag.", priceMinor: 1799, stock: 30, active: true, category: "electronics" },
  { id: id(93), sku: "SPEAKER-BT-WOOD", name: "Wood-Effect Bluetooth Speaker", description: "Bar-shaped Bluetooth speaker with a reddish wood-effect cabinet and four front-facing drivers. Sits neatly on a shelf or desk.", priceMinor: 4499, stock: 12, active: true, category: "electronics" },
  { id: id(75), sku: "PRINT-AGAPANTHUS", name: "Agapanthus Bloom Botanical Print A3", description: "A3 botanical photographic print of a round agapanthus flower head in close-up detail.", priceMinor: 2299, stock: 26, active: true, category: "prints-art" },
];
