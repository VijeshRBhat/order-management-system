import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { publicEnv } from "@/lib/public-env";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { adminEnv } from "@admin/lib/env";

/**
 * "View storefront" for a signed-in admin: opens the storefront already signed
 * in as the same account. The storefront is a separate origin with its own
 * session cookie, so this mints a single-use Supabase magic-link token for the
 * admin's own email (server-side, service role; no email is sent) and sends the
 * browser to the storefront's /auth/confirm, which verifies it with verifyOtp.
 *
 * POST only, same-origin only (Origin must be this console), admin only, and
 * only ever for the caller's own account.
 */
export async function POST(request: NextRequest) {
  const storefront = publicEnv.storefrontUrl;
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(adminEnv().NEXT_PUBLIC_SITE_URL).origin) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.redirect(new URL("/sign-in", request.url), 303);
  }

  const { data, error } = await createServiceRoleClient().auth.admin.generateLink({
    type: "magiclink",
    email: user.email,
  });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) {
    console.error("[admin] storefront handoff failed", { code: error?.code, status: error?.status });
    return NextResponse.redirect(storefront, 303);
  }

  const target = new URL("/auth/confirm", storefront);
  target.searchParams.set("token_hash", tokenHash);
  target.searchParams.set("type", "magiclink");
  target.searchParams.set("next", "/");
  const response = NextResponse.redirect(target, 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
