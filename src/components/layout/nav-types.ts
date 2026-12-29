/** Minimal category shape the header, mobile menu and footer need. */
export interface NavCategory {
  slug: string;
  name: string;
}

export function categoryHref(slug: string): string {
  return `/category/${encodeURIComponent(slug)}`;
}
