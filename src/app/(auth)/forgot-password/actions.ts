"use server";

import type { AuthFormState } from "@/components/auth/form-state";
import { serverEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { authServiceFailure, formSuccess, readForm, validationFailure } from "../form-results";
import { forgotPasswordSchema } from "../schemas";

const RESET_REQUESTED =
  "If an account exists for that email, we have sent a link to reset your password. " +
  "The link expires shortly, so use it soon.";

export async function forgotPasswordAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const input = readForm(formData, ["email"]);
  const values = { email: input.email ?? "" };
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error, values);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${serverEnv().NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/reset-password`,
  });

  // Rate limiting is per client, not per account, so reporting it reveals nothing about the email.
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") {
    return authServiceFailure(error, "forgot-password", values);
  }
  if (error) {
    console.error("[auth] forgot-password failed", { code: error.code, status: error.status });
  }
  return formSuccess(RESET_REQUESTED);
}
