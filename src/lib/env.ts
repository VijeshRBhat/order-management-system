import "server-only";
import { z } from "zod";

/**
 * Server-only environment. Importing this module from a client component is a
 * build error (`server-only`), which keeps the service-role key and Stripe
 * secrets out of browser bundles.
 */
const serverEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  // Standard (sk_) or restricted (rk_ / rkcs_, e.g. claimable sandbox) secret keys.
  STRIPE_SECRET_KEY: z.string().regex(/^(sk|rk|rkcs)_(test|live)_/),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith("whsec_"),
  NEXT_PUBLIC_SITE_URL: z.url(),
  CRON_SECRET: z.string().min(16),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const parsed = serverEnvSchema.safeParse(process.env);
    if (!parsed.success) {
      const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Invalid or missing server environment variables: ${keys}`);
    }
    cached = parsed.data;
  }
  return cached;
}
