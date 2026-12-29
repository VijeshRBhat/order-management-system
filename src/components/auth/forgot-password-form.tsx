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

export function ForgotPasswordForm({ action }: { action: AuthFormAction }) {
  const [state, formAction, pending] = useActionState(action, INITIAL_AUTH_FORM_STATE);

  if (state.status === "success") return <FormStatus state={state} />;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <FormStatus state={state} />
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
      <SubmitButton pending={pending} label="Send reset link" pendingLabel="Sending…" fullWidth />
    </form>
  );
}
