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

interface SignUpFormProps {
  action: AuthFormAction;
  next: string;
  passwordMinLength: number;
}

export function SignUpForm({ action, next, passwordMinLength }: SignUpFormProps) {
  const [state, formAction, pending] = useActionState(action, INITIAL_AUTH_FORM_STATE);

  if (state.status === "success") return <FormStatus state={state} />;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <FormStatus state={state} />
      <input type="hidden" name="next" value={next} />
      <TextField
        id="field-displayName"
        name="displayName"
        required
        label="Name"
        autoComplete="name"
        maxLength={100}
        defaultValue={previousValue(state, "displayName")}
        error={fieldError(state, "displayName")}
      />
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
        autoComplete="new-password"
        minLength={passwordMinLength}
        hint={`At least ${passwordMinLength} characters.`}
        error={fieldError(state, "password")}
      />
      <SubmitButton pending={pending} label="Create account" pendingLabel="Creating account…" fullWidth />
    </form>
  );
}
