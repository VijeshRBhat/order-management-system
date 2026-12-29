import type { AuthError } from "@supabase/supabase-js";
import { z } from "zod";
import type { AuthFormState } from "@/components/auth/form-state";

type FormValues = Partial<Record<string, string>>;

/** Read only string fields from FormData (files are ignored). */
export function readForm(formData: FormData, fields: readonly string[]): Record<string, string | undefined> {
  return Object.fromEntries(
    fields.map((field) => {
      const value = formData.get(field);
      return [field, typeof value === "string" ? value : undefined];
    }),
  );
}

export function validationFailure(error: z.ZodError, values?: FormValues): AuthFormState {
  const fieldErrors: Partial<Record<string, string>> = {};
  for (const [field, messages] of Object.entries(z.flattenError(error).fieldErrors)) {
    const first = (messages as string[] | undefined)?.[0];
    if (first) fieldErrors[field] = first;
  }
  return { status: "error", error: "Please correct the highlighted fields.", fieldErrors, values };
}

export function formFailure(error: string, values?: FormValues): AuthFormState {
  return { status: "error", error, values };
}

export function formSuccess(message: string): AuthFormState {
  return { status: "success", message };
}

/**
 * Map Supabase Auth failures that are not specific to the form (rate limits,
 * outages) to a safe message. Unexpected errors are logged without user input.
 */
export function authServiceFailure(error: AuthError, context: string, values?: FormValues): AuthFormState {
  if (error.code === "over_request_rate_limit" || error.code === "over_email_send_rate_limit") {
    return formFailure("Too many attempts. Please wait a few minutes and try again.", values);
  }
  console.error(`[auth] ${context} failed`, { code: error.code, status: error.status, message: error.message });
  return formFailure("Something went wrong. Please try again.", values);
}
