import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Domain error hierarchy. Server code throws these; server actions convert
 * them into an ActionResult with a user-safe message (see action-result.ts).
 */
export type DomainErrorCode =
  | "not_authenticated"
  | "not_authorized"
  | "validation_failed"
  | "invalid_items"
  | "product_unavailable"
  | "product_not_found"
  | "insufficient_stock"
  | "too_many_pending_orders"
  | "order_not_found"
  | "invalid_transition"
  | "transition_not_permitted"
  | "invalid_adjustment"
  | "payment_provider_error"
  | "unexpected";

export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotAuthenticatedError extends DomainError {
  constructor() {
    super("not_authenticated", "Please sign in to continue.");
  }
}

export class NotAuthorizedError extends DomainError {
  constructor() {
    super("not_authorized", "You do not have permission to do that.");
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, details?: Record<string, unknown>) {
    super("validation_failed", message, details);
  }
}

/** A unique constraint was violated; `constraint` is the Postgres constraint name when known. */
export class UniqueViolationError extends ValidationError {
  constructor(readonly constraint: string | null) {
    super("A record with that value already exists.");
  }
}

export class DuplicateSkuError extends ValidationError {
  constructor(sku: string) {
    super("Please correct the highlighted fields.", {
      fieldErrors: { sku: `A product with SKU ${sku} already exists.` },
    });
  }
}

export class InsufficientStockError extends DomainError {
  constructor(details: Record<string, unknown>) {
    const available = typeof details.available === "number" ? details.available : undefined;
    const sku = typeof details.sku === "string" ? ` (${details.sku})` : "";
    super(
      "insufficient_stock",
      available === undefined
        ? `Not enough stock${sku}.`
        : `Not enough stock${sku}: only ${available} available.`,
      details,
    );
  }
}

export class InvalidTransitionError extends DomainError {
  constructor(details?: Record<string, unknown>) {
    const from = details?.from ? ` from ${String(details.from)}` : "";
    const to = details?.to ? ` to ${String(details.to)}` : "";
    super("invalid_transition", `This order cannot move${from}${to}.`, details);
  }
}

export class PaymentProviderError extends DomainError {
  constructor(message = "The payment provider could not process the request. Please try again.") {
    super("payment_provider_error", message);
  }
}

const DB_MESSAGES: Partial<Record<string, string>> = {
  not_authenticated: "Please sign in to continue.",
  not_authorized: "You do not have permission to do that.",
  invalid_items: "Your cart contains invalid items.",
  product_unavailable: "A product in your cart is no longer available.",
  product_not_found: "Product not found.",
  too_many_pending_orders:
    "You have too many unpaid orders. Complete or wait for them to expire before starting another.",
  order_not_found: "Order not found.",
  transition_not_permitted: "That status change can only be made by the payment system.",
  invalid_adjustment: "Invalid stock adjustment.",
  mixed_currency: "Your cart contains products in different currencies.",
  order_total_too_large: "Order total is too large.",
  order_not_attachable: "This order can no longer be paid.",
  profile_not_found: "Your account profile is missing. Please contact support.",
};

function parseDetails(raw: string | null | undefined): Record<string, unknown> | undefined {
  if (!raw) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Translate a PostgREST error raised by our SQL functions (SQLSTATE P0001 with
 * a snake_case message) into a DomainError. Anything else is unexpected and is
 * logged server-side with full detail while the user sees a generic message.
 */
export function fromPostgrestError(error: PostgrestError, context: string): DomainError {
  const details = parseDetails(error.details);

  if (error.code === "P0001") {
    switch (error.message) {
      case "insufficient_stock":
        return new InsufficientStockError(details ?? {});
      case "invalid_transition":
        return new InvalidTransitionError(details);
      case "not_authenticated":
        return new NotAuthenticatedError();
      case "not_authorized":
        return new NotAuthorizedError();
      default: {
        const message = DB_MESSAGES[error.message];
        if (message) {
          const code = (
            [
              "invalid_items",
              "product_unavailable",
              "product_not_found",
              "too_many_pending_orders",
              "order_not_found",
              "transition_not_permitted",
              "invalid_adjustment",
            ] as const
          ).find((c) => c === error.message);
          return new DomainError(code ?? "validation_failed", message, details);
        }
      }
    }
  }

  if (error.code === "23505") {
    return new UniqueViolationError(/unique constraint "([^"]+)"/.exec(error.message)?.[1] ?? null);
  }
  if (error.code === "23514" || error.code === "22P02") {
    return new ValidationError("One or more values are invalid.", details);
  }

  console.error(`[db] ${context} failed`, {
    code: error.code,
    message: error.message,
    details: error.details,
    hint: error.hint,
  });
  return new DomainError("unexpected", "Something went wrong. Please try again.");
}
