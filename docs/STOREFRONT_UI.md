# Storefront UI

How the customer-facing storefront is put together: design tokens, shared
primitives, and page structure. Admin UI lives in the separate admin app and
is out of scope here.

## Design direction

Image-led, quiet, neutral. Cues from Shopify Dawn, Everlane, Allbirds and
Muji: large product photography, generous whitespace, one typeface (Geist)
at a tight scale, near-black primary actions, minimal chrome. Copy is honest:
no invented reviews, ratings, discounts or shipping promises. The announcement
bar states plainly that this is a demo store that takes Stripe test cards.

## Tokens (`src/app/globals.css`)

All shadcn token names are kept (`--background`, `--foreground`, `--primary`,
`--muted`, `--accent`, `--border`, `--ring`, ...) plus the project tokens
(`--brand`, `--brand-2`, `--success`, `--warning`, `--info` and their
`-foreground` pairs), so existing components keep working.

| Token | Purpose |
| --- | --- |
| `--background` / `--foreground` | Warm off-white page / near-black ink (inverted in dark mode) |
| `--surface` (`bg-surface`) | Neutral backdrop behind product photos and image tiles |
| `--primary` | Primary buttons: ink in light mode, off-white in dark mode |
| `--brand`, `--brand-2` | Neutral ink tones (the old violet/pink gradient is retired; `bg-brand-gradient` is now a subtle ink gradient) |
| `--success`, `--warning`, `--info` | Status colours; `-foreground` variants are the readable text tones |
| `--radius` | 0.625rem base. Product imagery uses `rounded-md`; pills use `rounded-full` |
| `--shadow-soft`, `--shadow-lift` | Very light elevation for overlays and floating controls |

Utilities: `eyebrow` (small uppercase section label), `glass` (sticky
header blur), `bg-surface`, `animate-fade-up`. `prefers-reduced-motion`
disables animations and transitions globally.

Light and dark are driven by `next-themes` (`class` strategy, system default).

## Primitives (`src/components/storefront/`)

Stable props; other features (product page, cart, orders) may import these.

| Component | Props | Notes |
| --- | --- | --- |
| `Price` | `{ amountMinor: number; currency: string; className?: string }` | Formats minor units with `formatMoney`; tabular figures. Server/client safe. |
| `ProductCard` | `{ product: StorefrontProduct; priority?: boolean }` | 4:5 image with hover zoom, category label, name, price, "Only N left" / "Sold out", quick add. Whole card links to `/products/[id]`. |
| `ProductCardSkeleton` | none | Same footprint as `ProductCard` (exported from `product-card.tsx`). |
| `ProductGrid` | `{ products: readonly StorefrontProduct[]; priorityCount?: number; className?: string }` | 2 / 3 / 4 columns. Renders nothing for an empty list (callers own empty states). |
| `SectionHeading` | `{ id?; title; eyebrow?; description?; action?: { href; label }; as?: "h1" \| "h2" \| "h3"; className? }` | Section title row with optional "View all" link. |
| `ProductMedia` | `{ src; alt; sizes; priority?; zoom?; aspect?: "portrait" \| "square" \| "landscape"; className?; imageClassName? }` | `next/image` (optimised) on the neutral surface; placeholder when no image. |
| `QuickAddButton` | `{ productId; productName; available; className? }` | Client. Adds 1 unit via `useCart().add(id, 1, maxSelectableQuantity(available))`; disabled when sold out or when the cart already holds every available unit. |
| `AvailabilityNote` | `{ available: number; className? }` | Card-sized stock note; renders nothing when stock is above `LOW_STOCK_THRESHOLD`. |
| `EmptyState` | `{ icon?; title; description?; children? }` | Dashed panel used by listing and search empty states. |
| `Breadcrumbs` | `{ items: { href?: string; label: string }[] }` | Accessible breadcrumb trail; last item is the current page. |
| `ProductListing` | see `product-listing.tsx` | Server-rendered listing body (breadcrumb, title, filter sidebar / mobile disclosure, active-filter chips, sort, grid, empty states). Filters are links; sort is a select that navigates. Pure helpers (parse, filter, sort, search, hrefs) live in `listing.ts`. |
| `ListingSkeleton` | `{ label?; count? }` | Loading placeholder matching `ProductListing`. |

Stock caps: quick add and the product page share `maxSelectableQuantity`
from `src/domain/cart-limits.ts`. The server re-checks stock under lock at
checkout, so the UI cap is guidance, not enforcement.

## Layout (`src/components/layout/`)

- **Announcement bar**: "Demo store — pay with test card 4242 4242 4242 4242".
- **Header** (sticky, blurred): logo, category nav (from
  `CatalogRepository.listCategories()`, fetched in the root layout; nothing
  renders if the list is empty or the query fails), search box (GET
  `/search?q=`), theme toggle, account menu, cart button that opens the
  mini-cart sheet. Admins get an "Admin dashboard" item linking to
  `publicEnv.adminUrl` (the separate admin app). Showing that link is a
  convenience, not access control.
- **Mobile**: hamburger sheet with search, categories, account links, sign out.
- **Sign-out** always clears the localStorage cart (user menu and mobile sheet).
- **Footer**: shop-by-category links, help links (account-aware), a short
  about blurb, small print.
- Skip link to `#main-content`, labelled landmarks, keyboard-operable menus.

## Pages

| Route | Rendering | Notes |
| --- | --- | --- |
| `/` | `force-dynamic` | Hero with a real catalogue photo, shop-by-category tiles, "New in" rail, feature band. |
| `/products` | `force-dynamic` | All products. Sort + filters via search params. No `products/loading.tsx`: it would also wrap `/products/[id]` and turn its 404s into streamed 200s. |
| `/category/[slug]` | `force-dynamic` | Unknown slug returns a real 404 (`notFound()` runs before any streaming boundary; there is deliberately no route-level `loading.tsx`). |
| `/search?q=` | `force-dynamic`, `noindex` | Case-insensitive match on name, description and SKU of active products; empty state suggests categories. |

Listing search params: `sort` = `featured` (default) \| `newest` \| `price-asc`
\| `price-desc` \| `name`; `category` = slug (on `/products` and `/search`);
`price` = `under-25` \| `25-50` \| `50-100` \| `over-100`; `stock` = `in`
(in-stock only). Unknown values are ignored. Filtering and sorting run on
the server over the active catalogue (small catalogue, single RPC).

`newest` ordering uses the catalogue's own order (the RPC returns products
newest first); `featured` keeps in-stock items ahead of sold-out ones.
