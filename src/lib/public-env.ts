/**
 * Public (browser-safe) configuration. Only NEXT_PUBLIC_* values belong here.
 * Accessed with literal property names so Next.js can inline them at build time.
 */
function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const publicEnv = {
  supabaseUrl: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: required(
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  ),
} as const;

export const PRODUCT_IMAGES_BUCKET = "product-images";

export function productImageUrl(imagePath: string | null): string | null {
  if (!imagePath) return null;
  return `${publicEnv.supabaseUrl}/storage/v1/object/public/${PRODUCT_IMAGES_BUCKET}/${imagePath}`;
}
