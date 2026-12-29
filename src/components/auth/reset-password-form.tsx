"use client";

import { useActionState } from "react";
import { INITIAL_AUTH_FORM_STATE, fieldError, type AuthFormAction } from "@/components/auth/form-state";
import { FormStatus } from "@/components/auth/form-status";
import { SubmitButton, TextField } from "@/components/forms/form-controls";

interface ResetPasswordFormProps {
  action: AuthFormAction;
  passwordMinLength: number;
}

export function ResetPasswordForm({ action, passwordMinLength }: ResetPasswordFormProps) {
  const [state, formAction, pending] = useActionState(action, INITIAL_AUTH_FORM_STATE);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <FormStatus state={state} />
      <TextField
        id="field-password"
        name="password"
        required
        label="New password"
        type="password"
        autoComplete="new-password"
        minLength={passwordMinLength}
        hint={`At least ${passwordMinLength} characters.`}
        error={fieldError(state, "password")}
      />
      <TextField
        id="field-confirmPassword"
        name="confirmPassword"
        required
        label="Confirm new password"
        type="password"
        autoComplete="new-password"
        minLength={passwordMinLength}
        error={fieldError(state, "confirmPassword")}
      />
      <SubmitButton pending={pending} label="Update password" pendingLabel="Updating…" fullWidth />
    </form>
  );
}
