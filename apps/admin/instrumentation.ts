/**
 * Fail fast at server start if the admin deployment is misconfigured
 * (missing Supabase/Stripe keys, site or storefront URL). Only key names are
 * reported, never values.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { adminEnvSchema, parseEnv } = await import("@/lib/env-schema");
  parseEnv(adminEnvSchema);
}
