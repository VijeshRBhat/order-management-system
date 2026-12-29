/**
 * State returned by auth server actions to their `useActionState` forms.
 * `values` echoes back non-secret inputs (never passwords) so a failed
 * submission does not clear what the user typed.
 */
export type AuthFormState =
  | { status: "idle" }
  | { status: "success"; message: string }
  | {
      status: "error";
      error: string;
      fieldErrors?: Partial<Record<string, string>>;
      values?: Partial<Record<string, string>>;
    };

export const INITIAL_AUTH_FORM_STATE: AuthFormState = { status: "idle" };

export type AuthFormAction = (state: AuthFormState, formData: FormData) => Promise<AuthFormState>;

export function fieldError(state: AuthFormState, name: string): string | undefined {
  return state.status === "error" ? state.fieldErrors?.[name] : undefined;
}

export function previousValue(state: AuthFormState, name: string): string | undefined {
  return state.status === "error" ? state.values?.[name] : undefined;
}
