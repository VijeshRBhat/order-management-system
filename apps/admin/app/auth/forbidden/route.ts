import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Target of requireAdminPage for a signed-in non-admin (e.g. an account
 * demoted after signing in). Server components cannot clear cookies, so this
 * route handler does it, then shows the "no admin access" message on /sign-in.
 *
 * Safe as a GET: it only ever signs out accounts that are not admins, so a
 * cross-site link cannot log an admin out.
 */
export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  const url = request.nextUrl.clone();
  url.search = "";

  if (user?.role === "admin") {
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  if (user) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) console.error("[admin-auth] forbidden sign-out failed", { code: error.code, status: error.status });
  }

  url.pathname = "/sign-in";
  url.search = "?error=forbidden";
  return NextResponse.redirect(url);
}
