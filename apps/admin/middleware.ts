import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Admin console middleware: refreshes the Supabase session cookie (scoped to
 * this origin) and sends signed-out visitors to /sign-in early. Not a security
 * boundary on its own: every admin page calls requireAdminPage and every server
 * action calls requireAdmin, and RLS / RPC role checks enforce it again in the DB.
 */
const PUBLIC_PATHS = ["/sign-in", "/auth/forbidden"];

export async function middleware(request: NextRequest) {
  const { response, user } = await updateSession(request);
  const { pathname, search } = request.nextUrl;

  if (!user && !PUBLIC_PATHS.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
