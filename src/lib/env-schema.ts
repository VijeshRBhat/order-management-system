import { z } from "zod";

/**
 * Environment schemas, free of `server-only` so they can also be used from
 * instrumentation (startup validation). Values are only ever read through
 * `serverEnv()` / `storefrontEnv()` in env.ts or the admin app's env module.
 *
 * Two deployments share this code: the storefront (repo root) and the admin
 * console (apps/admin). `sharedEnvSchema` holds what both need; secrets only
 * the storefront uses (Stripe webhook, cron) are added by `storefrontEnvSchema`
 * so the admin deployment never has to be given them.
 */
export const sharedEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  // Standard (sk_) or restricted (rk_ / rkcs_, e.g. claimable sandbox) secret keys.
  STRIPE_SECRET_KEY: z.string().regex(/^(sk|rk|rkcs)_(test|live)_/),
  /** Absolute base URL of the deployment this code is running in. */
  NEXT_PUBLIC_SITE_URL: z.url(),
});

export const storefrontEnvSchema = sharedEnvSchema.extend({
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  CRON_SECRET: z.string().min(16),
});

export const adminEnvSchema = sharedEnvSchema.extend({
  NEXT_PUBLIC_STOREFRONT_URL: z.url(),
});

/** Validate process.env against a schema, naming (never printing) any bad keys. */
export function parseEnv<S extends z.ZodType>(schema: S): z.output<S> {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid or missing server environment variables: ${keys}`);
  }
  return parsed.data;
}
