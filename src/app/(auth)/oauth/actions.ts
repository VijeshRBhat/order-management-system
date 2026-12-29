"use server";

import { redirect } from "next/navigation";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";

/**
 * Starts Google sign-in (Supabase OAuth, PKCE). Google returns to
 * /auth/confirm, which exchanges the code for a session and then redirects to
 * the validated `next` path.
 */
export async function signInWithGoogleAction(formData: FormData): Promise<void> {
  const raw = formData.get("next");
  const next = safeRedirectPath(typeof raw === "string" ? raw : undefined);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${serverEnv().NEXT_PUBLIC_SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) {
    console.warn("[auth] google oauth start failed", { code: error?.code, status: error?.status });
    redirect("/sign-in?error=oauth_failed");
  }
  redirect(data.url);
}
