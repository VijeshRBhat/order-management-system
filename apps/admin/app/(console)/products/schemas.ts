import { z } from "zod";
import { parseMoneyToMinor } from "@/domain/money";

/** Largest single price, kept below the per-order total cap enforced in create_order. */
const MAX_PRICE_MINOR = 99_999_999;

const skuSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9][A-Z0-9-]{1,63}$/,
    "SKU must be 2–64 characters: letters, digits and hyphens, not starting with a hyphen.",
  );

const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required.")
  .max(200, "Name must be 200 characters or fewer.");

const descriptionSchema = z
  .string()
  .trim()
  .max(5000, "Description must be 5000 characters or fewer.");

/** Price typed in major units ("12.99") converted to integer minor units. */
const priceSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const minor = parseMoneyToMinor(value);
    if (minor === null || minor <= 0 || minor > MAX_PRICE_MINOR) {
      ctx.addIssue({
        code: "custom",
        message: "Enter a price between 0.01 and 999999.99 with up to two decimals.",
      });
      return z.NEVER;
    }
    return minor;
  });

/** Empty select value means "no category". */
const categoryIdSchema = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .pipe(z.guid("Choose a valid category.").nullable());

const productFields = {
  sku: skuSchema,
  categoryId: categoryIdSchema,
  name: nameSchema,
  description: descriptionSchema,
  priceMinor: priceSchema,
};

export const createProductSchema = z.object({
  ...productFields,
  initialStock: z.coerce
    .number({ message: "Enter a whole number." })
    .int("Enter a whole number.")
    .min(0, "Stock cannot be negative.")
    .max(1_000_000, "Stock must be 1,000,000 or less."),
  active: z.boolean(),
});

export const updateProductSchema = z.object(productFields);

export const stockAdjustmentSchema = z.object({
  delta: z.coerce
    .number({ message: "Enter a whole number." })
    .int("Enter a whole number.")
    .min(-1_000_000, "Adjustments are limited to 1,000,000 units.")
    .max(1_000_000, "Adjustments are limited to 1,000,000 units.")
    .refine((value) => value !== 0, "Enter a non-zero amount."),
  reason: z
    .string()
    .trim()
    .min(1, "A reason is required.")
    .max(500, "Reason must be 500 characters or fewer."),
});
