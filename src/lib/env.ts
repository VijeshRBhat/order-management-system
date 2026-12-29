import "server-only";
import type { z } from "zod";
import { parseEnv, sharedEnvSchema, storefrontEnvSchema } from "@/lib/env-schema";

/**
 * Server-only environment. Importing this module from a client component is a
 * build error (`server-only`), which keeps the service-role key and Stripe
 * secrets out of browser bundles. Schemas live in env-schema.ts.
 */
export type ServerEnv = z.infer<typeof sharedEnvSchema>;
export type StorefrontEnv = z.infer<typeof storefrontEnvSchema>;

let cachedShared: ServerEnv | undefined;
let cachedStorefront: StorefrontEnv | undefined;

/** Variables every deployment (storefront and admin) needs. */
export function serverEnv(): ServerEnv {
  cachedShared ??= parseEnv(sharedEnvSchema);
  return cachedShared;
}

/** Storefront-only secrets (Stripe webhook signing secret, cron secret) plus the shared set. */
export function storefrontEnv(): StorefrontEnv {
  cachedStorefront ??= parseEnv(storefrontEnvSchema);
  return cachedStorefront;
}
