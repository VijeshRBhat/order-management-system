"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NOT_ADMIN_MESSAGE } from "@admin/lib/auth-messages";
import type { SignInState } from "@admin/lib/sign-in-state";

const INVALID_CREDENTIALS = "Incorrect email or password.";

const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email({ error: "Enter a valid email address." })),
  password: z.string().min(1, { error: "Enter your password." }),
  next: z
    .string()
    .optional()
    .transform((value) => safeRedirectPath(value)),
});

function text(formData: FormData, name: string): string | undefined {
  const value = formData.get(name);
  return typeof value === "string" ? value : undefined;
}

/**
 * Email + password sign-in for the admin console. The role is read from
 * public.profiles (never from user metadata) right after authenticating;
 * a non-admin is signed straight back out so no customer session ever
 * exists on the admin origin. Sign-outs here use scope "local": they end this
 * console's session only, not the same account's storefront session.
 */
export async function adminSignInAction(_state: SignInState, formData: FormData): Promise<SignInState> {
  const email = text(formData, "email") ?? "";
  const parsed = signInSchema.safeParse({ email, password: text(formData, "password"), next: text(formData, "next") });
  if (!parsed.success) {
    const fieldErrors: Partial<Record<"email" | "password", string>> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if ((key === "email" || key === "password") && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { status: "error", error: "Please correct the highlighted fields.", fieldErrors, email };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    if (error?.code === "over_request_rate_limit") {
      return { status: "error", error: "Too many attempts. Please wait a few minutes and try again.", email };
    }
    if (error && (error.status ?? 500) >= 500) {
      console.error("[admin-auth] sign-in failed", { code: error.code, status: error.status });
      return { status: "error", error: "Something went wrong. Please try again.", email };
    }
    if (error?.code === "email_not_confirmed") {
      return { status: "error", error: "Please confirm your email address first.", email };
    }
    return { status: "error", error: INVALID_CREDENTIALS, email };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  if (profileError || profile?.role !== "admin") {
    if (profileError) console.error("[admin-auth] profile lookup failed", { userId: data.user.id, code: profileError.code });
    await supabase.auth.signOut({ scope: "local" });
    return { status: "error", error: NOT_ADMIN_MESSAGE, email };
  }

  redirect(parsed.data.next);
}

/** POST-only (form submission) so sign-out cannot be triggered by a cross-site link or prefetch. */
export async function adminSignOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("[admin-auth] sign-out failed", { code: error.code, status: error.status });
  redirect("/sign-in");
}
