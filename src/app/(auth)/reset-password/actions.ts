"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AuthFormState } from "@/components/auth/form-state";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { authServiceFailure, formFailure, readForm, validationFailure } from "../form-results";
import { resetPasswordSchema } from "../schemas";

export async function resetPasswordAction(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse(readForm(formData, ["password", "confirmPassword"]));
  if (!parsed.success) return validationFailure(parsed.error);

  // The recovery link (via /auth/confirm) establishes the session that authorises this change.
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return formFailure("Your reset link has expired. Please request a new one.");
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") {
      return {
        status: "error",
        error: "Please choose a different password.",
        fieldErrors: { password: "Your new password must be different from your current one." },
      };
    }
    if (error.code === "weak_password") {
      return {
        status: "error",
        error: "Please choose a stronger password.",
        fieldErrors: { password: "This password is too weak or has appeared in a data breach." },
      };
    }
    return authServiceFailure(error, "reset-password");
  }

  revalidatePath("/", "layout");
  redirect("/");
}
