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
];
