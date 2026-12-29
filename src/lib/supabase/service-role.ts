import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { serverEnv } from "@/lib/env";
import type { AppSupabaseClient } from "@/lib/supabase/server";

/**
 * Service-role client: bypasses RLS. Restricted to trusted server paths that
 * have no end-user session — the Stripe webhook, the checkout session attach
 * step, and the reservation-expiry cron. Never use it to serve user reads.
 */
let client: AppSupabaseClient | undefined;

export function createServiceRoleClient(): AppSupabaseClient {
  if (!client) {
    const env = serverEnv();
    client = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return client;
}
