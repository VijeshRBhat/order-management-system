"use client";

import { useActionState } from "react";
import {
  INITIAL_AUTH_FORM_STATE,
  fieldError,
  previousValue,
  type AuthFormAction,
} from "@/components/auth/form-state";
import { FormStatus } from "@/components/auth/form-status";
import { SubmitButton, TextField } from "@/components/forms/form-controls";

interface SignInFormProps {
  action: AuthFormAction;
  next: string;
}

export function SignInForm({ action, next }: SignInFormProps) {
  const [state, formAction, pending] = useActionState(action, INITIAL_AUTH_FORM_STATE);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <FormStatus state={state} />
      <input type="hidden" name="next" value={next} />
      <TextField
        id="field-email"
        name="email"
        required
        label="Email"
        type="email"
        autoComplete="email"
        defaultValue={previousValue(state, "email")}
        error={fieldError(state, "email")}
      />
      <TextField
        id="field-password"
        name="password"
        required
        label="Password"
        type="password"
        autoComplete="current-password"
        error={fieldError(state, "password")}
      />
      <SubmitButton pending={pending} label="Sign in" pendingLabel="Signing in…" fullWidth />
    </form>
  );
}
