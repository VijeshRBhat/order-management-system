import { z } from "zod";
import { ValidationError } from "@/lib/errors";

/** Read a text field from FormData; missing values and files become "". */
export function textField(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/**
 * Parse input with a zod schema. On failure, throw a ValidationError whose
 * details carry one message per field (surfaced by runAction as fieldErrors).
 */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "form";
    fieldErrors[key] ??= issue.message;
  }
  throw new ValidationError("Please correct the highlighted fields.", { fieldErrors });
}

/** Optional free-text note: trimmed, empty becomes null. */
export const optionalNoteSchema = z
  .string()
  .trim()
  .max(1000, "Notes must be 1000 characters or fewer.")
  .transform((value) => (value.length > 0 ? value : null));
