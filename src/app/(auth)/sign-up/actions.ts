"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AuthFormState } from "@/components/auth/form-state";
import { serverEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { authServiceFailure, formSuccess, readForm, validationFailure } from "../form-results";
import { signUpSchema } from "../schemas";

const CHECK_EMAIL =
  "Check your email for a confirmation link to finish creating your account. " +
  "If you already have an account, sign in or reset your password instead.";

export async function signUpAction(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const input = readForm(formData, ["displayName", "email", "password", "next"]);
  const values = { displayName: input.displayName ?? "", email: input.email ?? "" };
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error, values);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // Only the display name is read from metadata (see handle_new_user); role is never trusted from here.
      data: { display_name: parsed.data.displayName },
      emailRedirectTo: `${serverEnv().NEXT_PUBLIC_SITE_URL}/auth/confirm?next=/`,
    },
  });

  if (error) {
    // Same response as a fresh sign-up so the form cannot be used to discover registered emails.
    if (error.code === "user_already_exists" || error.code === "email_exists") return formSuccess(CHECK_EMAIL);
    if (error.code === "weak_password") {
      return {
        status: "error",
        error: "Please choose a stronger password.",
        fieldErrors: { password: "This password is too weak or has appeared in a data breach." },
        values,
      };
    }
    return authServiceFailure(error, "sign-up", values);
  }

  // A session is returned only when email confirmation is disabled for the project.
  if (data.session) {
    revalidatePath("/", "layout");
    redirect(parsed.data.next);
  }
  return formSuccess(CHECK_EMAIL);
}
