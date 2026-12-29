import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Refreshes the auth session and does an early redirect for signed-out users
 * hitting protected pages. Not a security boundary on its own: pages, server
 * actions and route handlers re-verify the user (and role) server-side.
 */
const PROTECTED_PREFIXES = ["/orders", "/checkout"];
// /admin is not handled here: next.config.ts 308-redirects it to the separate admin app.

export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (!user && PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Skip static assets and the Stripe/cron endpoints (they authenticate by signature/secret).
    "/((?!_next/static|_next/image|favicon.ico|api/stripe/webhook|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
