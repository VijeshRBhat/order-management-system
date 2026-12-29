import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Landing endpoint for Supabase email links (sign-up confirmation, password
 * recovery). Supports both the token_hash + type template and the PKCE
 * `code` flow. On success the session cookie is set and the user is sent to
 * the validated `next` path; otherwise to the sign-in page with a fixed code.
 */
const EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && EMAIL_OTP_TYPES.has(value);
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeRedirectPath(searchParams.get("next"));
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const code = searchParams.get("code");

  const supabase = await createSupabaseServerClient();
  let verified = false;
  // Set when Supabase already verified the email but this browser lacks the
  // PKCE verifier (link opened in another browser/app than the sign-up one).
  let confirmedElsewhere = false;

  if (tokenHash && isEmailOtpType(type)) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) console.warn("[auth] verifyOtp failed", { code: error.code, status: error.status });
    verified = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) console.warn("[auth] exchangeCodeForSession failed", { code: error.code, status: error.status });
    verified = !error;
    confirmedElsewhere = error?.code === "pkce_code_verifier_not_found";
  }

  const destination = verified
    ? next
    : confirmedElsewhere
      ? `/sign-in?notice=email_confirmed&next=${encodeURIComponent(next)}`
      : "/sign-in?error=link_invalid";
  return NextResponse.redirect(new URL(destination, request.url));
}
