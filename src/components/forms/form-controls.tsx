import type { ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";

const CONTROL_CLASS =
  "block w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm placeholder:text-zinc-400 focus-visible:border-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none aria-invalid:border-red-600";

interface FieldProps {
  id: string;
  name: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  defaultValue?: string;
  maxLength?: number;
}

interface TextFieldProps extends FieldProps {
  type?: "text" | "email" | "password";
  autoComplete?: string;
  minLength?: number;
  inputMode?: "text" | "decimal" | "numeric";
  pattern?: string;
  autoCapitalize?: "characters" | "off";
}

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  return [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
}

function FieldMessages({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  return (
    <>
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-zinc-600">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </>
  );
}

/** Labelled single-line input with hint and error wired via aria-describedby. */
export function TextField({
  id,
  name,
  label,
  hint,
  error,
  required = false,
  type = "text",
  ...rest
}: TextFieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">
        {label}
        {required ? <span className="text-zinc-500"> (required)</span> : null}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={CONTROL_CLASS}
        {...rest}
      />
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}

/** Labelled multi-line input. */
export function TextAreaField({ id, name, label, hint, error, required = false, ...rest }: FieldProps) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium text-zinc-800">
        {label}
        {required ? <span className="text-zinc-500"> (required)</span> : null}
      </label>
      <textarea
        id={id}
        name={name}
        rows={4}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={CONTROL_CLASS}
        {...rest}
      />
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}

/** Form-level message: errors as an alert, success as a polite status. */
export function FormMessage({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return tone === "error" ? (
    <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {children}
    </p>
  ) : (
    <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
      {children}
    </p>
  );
}

/** Form-level outcome of an ActionResult. */
export function FormAlert({
  result,
  successMessage,
}: {
  result: ActionResult<unknown> | null;
  successMessage?: string;
}) {
  if (!result) return null;
  if (!result.ok) return <FormMessage tone="error">{result.error}</FormMessage>;
  return successMessage ? <FormMessage tone="success">{successMessage}</FormMessage> : null;
}

const BUTTON_VARIANTS = {
  primary: "bg-zinc-900 text-white hover:bg-zinc-700 focus-visible:ring-zinc-900",
  secondary: "border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50 focus-visible:ring-zinc-900",
  danger: "bg-red-700 text-white hover:bg-red-600 focus-visible:ring-red-700",
} as const;

export function buttonClass(variant: keyof typeof BUTTON_VARIANTS = "primary"): string {
  return `inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON_VARIANTS[variant]}`;
}

export function SubmitButton({
  pending,
  label,
  pendingLabel,
  variant = "primary",
  fullWidth = false,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
  variant?: keyof typeof BUTTON_VARIANTS;
  fullWidth?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className={fullWidth ? `${buttonClass(variant)} w-full` : buttonClass(variant)}
    >
      {pending ? pendingLabel : label}
    </button>
  );
}

/** Field-level error for a key, if the last result failed validation. */
export function fieldError(result: ActionResult<unknown> | null, key: string): string | undefined {
  return result && !result.ok ? result.fieldErrors?.[key] : undefined;
}
