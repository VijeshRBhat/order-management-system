/** State returned by the admin sign-in action to its `useActionState` form. Never echoes the password. */
export type SignInState =
  | { status: "idle" }
  | {
      status: "error";
      error: string;
      fieldErrors?: Partial<Record<"email" | "password", string>>;
      email?: string;
    };

export const INITIAL_SIGN_IN_STATE: SignInState = { status: "idle" };
