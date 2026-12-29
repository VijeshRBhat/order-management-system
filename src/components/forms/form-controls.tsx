import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { PasswordInput } from "@/components/forms/password-input";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

const CONTROL_CLASS = "h-10 rounded-xl bg-background px-3 shadow-xs dark:bg-input/30";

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

function FieldLabel({ id, label, required }: { id: string; label: string; required: boolean }) {
  return (
    <Label htmlFor={id} className="gap-1 text-foreground">
      {label}
      {required ? (
        <span aria-hidden="true" className="text-destructive">
          *
        </span>
      ) : null}
    </Label>
  );
}

function FieldMessages({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  return (
    <>
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1.5 text-sm text-destructive animate-fade-up">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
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
  const controlProps = {
    id,
    name,
    required,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy(id, hint, error),
    className: CONTROL_CLASS,
    ...rest,
  };

  return (
    <div className="space-y-2">
      <FieldLabel id={id} label={label} required={required} />
      {type === "password" ? <PasswordInput {...controlProps} /> : <Input type={type} {...controlProps} />}
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}

/** Labelled multi-line input. */
export function TextAreaField({ id, name, label, hint, error, required = false, ...rest }: FieldProps) {
  return (
    <div className="space-y-2">
      <FieldLabel id={id} label={label} required={required} />
      <Textarea
        id={id}
        name={name}
        rows={4}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className="min-h-24 rounded-xl bg-background px-3 shadow-xs dark:bg-input/30"
        {...rest}
      />
      <FieldMessages id={id} hint={hint} error={error} />
    </div>
  );
}

/** Form-level message: errors as an alert, success as a polite status. */
export function FormMessage({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  const Icon = tone === "error" ? AlertCircle : CheckCircle2;

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm animate-fade-up",
        tone === "error"
          ? "border-destructive/25 bg-destructive/8 text-destructive"
          : "border-success/30 bg-success/10 text-success-foreground",
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 leading-relaxed">{children}</div>
    </div>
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
  primary: "default",
  secondary: "outline",
  danger: "destructive",
} as const;

type ButtonVariant = keyof typeof BUTTON_VARIANTS;

/** Class names for links/buttons that should look like buttons (maps onto shadcn `buttonVariants`). */
export function buttonClass(variant: ButtonVariant = "primary"): string {
  return cn(buttonVariants({ variant: BUTTON_VARIANTS[variant], size: "lg" }), "h-10 rounded-xl px-4 shadow-xs");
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
  variant?: ButtonVariant;
  fullWidth?: boolean;
}) {
  return (
    <button type="submit" disabled={pending} className={cn(buttonClass(variant), fullWidth && "w-full")}>
      {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
      {pending ? pendingLabel : label}
    </button>
  );
}

/** Field-level error for a key, if the last result failed validation. */
export function fieldError(result: ActionResult<unknown> | null, key: string): string | undefined {
  return result && !result.ok ? result.fieldErrors?.[key] : undefined;
}
