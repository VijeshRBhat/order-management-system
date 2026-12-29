import "server-only";
import type { AppSupabaseClient } from "@/lib/supabase/server";

/** How long after opening a reset link the password may be changed. */
const RECOVERY_WINDOW_SECONDS = 15 * 60;

/**
 * True only for a session created from an emailed link (password reset) in
 * the last few minutes. Supabase records how the session was authenticated in
 * the signed JWT's `amr` claim: "otp" for email links, "password" for a normal
 * sign-in. Without this, anyone holding a signed-in browser could change the
 * password without knowing the current one.
 */
export async function isRecentRecoverySession(supabase: AppSupabaseClient): Promise<boolean> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return false;

  const now = Math.floor(Date.now() / 1000);
  return (data.claims.amr ?? []).some(
    (entry) =>
      typeof entry === "object" &&
      entry.method === "otp" &&
      now - entry.timestamp <= RECOVERY_WINDOW_SECONDS,
  );
}
