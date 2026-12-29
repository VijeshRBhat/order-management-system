import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "@/lib/database.types";
import { publicEnv } from "@/lib/public-env";

export type AppSupabaseClient = SupabaseClient<Database>;

/**
 * Request-scoped client acting as the signed-in user (or anon). Every query
 * runs under RLS with the user's JWT. Use this for all user-facing reads and
 * for admin operations (admin rights are enforced by RLS + RPC role checks).
 */
export async function createSupabaseServerClient(): Promise<AppSupabaseClient> {
  const cookieStore = await cookies();

  return createServerClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The middleware refreshes the session cookie on the next request.
        }
      },
    },
  });
}
