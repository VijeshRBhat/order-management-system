/**
 * Public (browser-safe) configuration. Only NEXT_PUBLIC_* values belong here.
 * Accessed with literal property names so Next.js can inline them at build time.
 */
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

/** Production URLs of the two deployments; overridden per environment. */
const DEFAULT_ADMIN_URL = "https://vijesh-order-admin.vercel.app";
const DEFAULT_STOREFRONT_URL = "https://vijesh-order-management.vercel.app";

function withoutTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export const publicEnv = {
  supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: required(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  ),
  /** Admin console origin (separate app in apps/admin). The storefront links and redirects here. */
  adminUrl: withoutTrailingSlash(process.env.NEXT_PUBLIC_ADMIN_URL || DEFAULT_ADMIN_URL),
  /** Storefront origin. The admin console links here (and to its /forgot-password). */
  storefrontUrl: withoutTrailingSlash(process.env.NEXT_PUBLIC_STOREFRONT_URL || DEFAULT_STOREFRONT_URL),
} as const;

export const PRODUCT_IMAGES_BUCKET = "product-images";

export function productImageUrl(imagePath: string | null): string | null {
  if (!imagePath) return null;
  return `${publicEnv.supabaseUrl}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/${imagePath}`;
}
