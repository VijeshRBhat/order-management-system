import { DomainError, type DomainErrorCode } from "@/lib/errors";

/** Serializable result returned from every server action. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; code: DomainErrorCode; error: string; fieldErrors?: Record<string, string> };

export function ok<T>(data: T): ActionResult<T>;
export function ok(): ActionResult<undefined>;
export function ok<T>(data?: T): ActionResult<T | undefined> {
  return { ok: true, data };
}

export function fail(
  code: DomainErrorCode,
  error: string,
  fieldErrors?: Record<string, string>,
): ActionResult<never> {
  return { ok: false, code, error, fieldErrors };
}

/**
 * Run a server-action body and map thrown errors to an ActionResult.
 * Domain errors carry user-safe messages; anything else is logged and hidden.
 * Next.js control-flow errors (redirect / notFound) are rethrown untouched.
 */
export async function runAction<T>(
  name: string,
  body: () => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await body() };
  } catch (error) {
    if (isNextControlFlowError(error)) throw error;
    if (error instanceof DomainError) {
      return { ok: false, code: error.code, error: error.message, fieldErrors: fieldErrorsOf(error) };
    }
    console.error(`[action] ${name} failed`, error);
    return { ok: false, code: "unexpected", error: "Something went wrong. Please try again." };
  }
}

/** A ValidationError may carry per-field messages in details.fieldErrors. */
function fieldErrorsOf(error: DomainError): Record<string, string> | undefined {
  const raw = error.code === "validation_failed" ? error.details?.fieldErrors : undefined;
  if (!raw || typeof raw !== "object") return undefined;
  const entries = Object.entries(raw).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  );
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function isNextControlFlowError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("digest" in error)) return false;
  const digest = (error as { digest: unknown }).digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK"))
  );
}
