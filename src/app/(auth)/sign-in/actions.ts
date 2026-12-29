"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AuthFormState } from "@/components/auth/form-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { authServiceFailure, formFailure, readForm, validationFailure } from "../form-results";
import { signInSchema } from "../schemas";

const INVALID_CREDENTIALS = "Incorrect email or password.";

export async function signInAction(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const input = readForm(formData, ["email", "password", "next"]);
  const values = { email: input.email ?? "" };
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return validationFailure(parsed.error, values);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    // Supabase only reports email_not_confirmed after the password matched,
    // so surfacing it does not reveal whether an arbitrary email is registered.
    if (error.code === "email_not_confirmed") {
      return formFailure("Please confirm your email address using the link we sent you.", values);
    }
    if (error.code === "over_request_rate_limit" || (error.status ?? 500) >= 500) {
      return authServiceFailure(error, "sign-in", values);
    }
    return formFailure(INVALID_CREDENTIALS, values);
  }

  revalidatePath("/", "layout");
  redirect(parsed.data.next);
}
