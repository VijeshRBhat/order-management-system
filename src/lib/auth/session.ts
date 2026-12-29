import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { AppRole } from "@/lib/database.types";
import { NotAuthenticatedError, NotAuthorizedError } from "@/lib/errors";
import { createSupabaseServerClient, type AppSupabaseClient } from "@/lib/supabase/server";

export interface SessionUser {
  id: string;
  email: string;
  displayName: string | null;
  role: AppRole;
}

export interface AuthContext {
  user: SessionUser;
  supabase: AppSupabaseClient;
}

/**
 * Resolve the current user. Identity is verified with the Supabase Auth server
 * (getUser, not getSession) and the role is read from public.profiles — never
 * from client-supplied state or user metadata. Memoised per request.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, email, display_name, role")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    console.error("[auth] profile lookup failed", { userId: user.id, error });
    return null;
  }

  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.display_name,
    role: profile.role,
  };
});

/** For server actions / route handlers: throws if not signed in. */
export async function requireUser(): Promise<AuthContext> {
  const user = await getSessionUser();
  if (!user) throw new NotAuthenticatedError();
  return { user, supabase: await createSupabaseServerClient() };
}

/** For server actions / route handlers: throws unless the caller is an admin. */
export async function requireAdmin(): Promise<AuthContext> {
  const ctx = await requireUser();
  if (ctx.user.role !== "admin") throw new NotAuthorizedError();
  return ctx;
}

/** For server components / layouts: redirects instead of throwing. */
export async function requireUserPage(nextPath: string): Promise<AuthContext> {
  const user = await getSessionUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(nextPath)}`);
  return { user, supabase: await createSupabaseServerClient() };
}

export async function requireAdminPage(nextPath: string): Promise<AuthContext> {
  const ctx = await requireUserPage(nextPath);
  if (ctx.user.role !== "admin") redirect("/?error=forbidden");
  return ctx;
}
