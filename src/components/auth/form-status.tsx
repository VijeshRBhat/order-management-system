import { FormMessage } from "@/components/forms/form-controls";
import type { AuthFormState } from "@/components/auth/form-state";

/** Announces the form-level outcome of an auth action. */
export function FormStatus({ state }: { state: AuthFormState }) {
  if (state.status === "error") return <FormMessage tone="error">{state.error}</FormMessage>;
  if (state.status === "success") return <FormMessage tone="success">{state.message}</FormMessage>;
  return null;
}
