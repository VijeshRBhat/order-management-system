"use client";

import { AlertCircle } from "lucide-react";
import { useActionState } from "react";
import { SubmitButton, TextField } from "@/components/forms/form-controls";
import { INITIAL_SIGN_IN_STATE, type SignInState } from "@admin/lib/sign-in-state";

interface AdminSignInFormProps {
  action: (state: SignInState, formData: FormData) => Promise<SignInState>;
  next: string;
  /** Message carried over from a redirect (e.g. a non-admin was signed out). */
  notice?: string;
}

export function AdminSignInForm({ action, next, notice }: AdminSignInFormProps) {
  const [state, formAction, pending] = useActionState(action, INITIAL_SIGN_IN_STATE);
  const error = state.status === "error" ? state.error : notice;
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}
      <input type="hidden" name="next" value={next} />
      <TextField
        id="field-email"
        name="email"
        required
        label="Email"
        type="email"
        autoComplete="username"
        defaultValue={state.status === "error" ? state.email : undefined}
        error={fieldErrors?.email}
      />
      <TextField
        id="field-password"
        name="password"
        required
        label="Password"
        type="password"
        autoComplete="current-password"
        error={fieldErrors?.password}
      />
      <SubmitButton pending={pending} label="Sign in" pendingLabel="Signing in…" fullWidth />
    </form>
  );
}
