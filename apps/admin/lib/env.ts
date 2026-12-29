import "server-only";
import type { z } from "zod";
import { adminEnvSchema, parseEnv } from "@/lib/env-schema";

export type AdminEnv = z.infer<typeof adminEnvSchema>;

let cached: AdminEnv | undefined;

/**
 * Admin deployment environment: the shared set (Supabase, service-role key,
 * Stripe secret key, NEXT_PUBLIC_SITE_URL = this console's URL) plus the
 * storefront URL. The Stripe webhook secret and cron secret are deliberately
 * not required: those endpoints only exist on the storefront.
 */
export function adminEnv(): AdminEnv {
  cached ??= parseEnv(adminEnvSchema);
  return cached;
}
