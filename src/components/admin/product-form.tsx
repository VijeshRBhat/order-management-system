"use client";

import {
  FormAlert,
  SubmitButton,
  TextAreaField,
  TextField,
  fieldError,
} from "@/components/forms/form-controls";
import { useActionForm, type FormAction } from "@/components/admin/use-action-form";

export interface ProductFormValues {
  id: string;
  sku: string;
  name: string;
  description: string;
  /** Price in major units, e.g. "12.99". */
  price: string;
}

const SKU_HINT = "Uppercase letters, digits and hyphens, e.g. TSHIRT-BLK-M.";
const PRICE_HINT = "In pounds, e.g. 12.99.";

/**
 * Create a product (with initial stock), or edit an existing product's details.
 * `action` is the matching server action, bound to the product id when editing.
 */
export function ProductForm({
  product,
  action,
}: {
  product?: ProductFormValues;
  action: FormAction<string | undefined>;
}) {
  const { result, pending, onSubmit } = useActionForm<string | undefined>(action);
  const isNew = !product;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4" aria-label={isNew ? "New product" : "Product details"}>
      <FormAlert result={result} successMessage="Product saved." />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="product-sku"
          name="sku"
          label="SKU"
          required
          maxLength={64}
          autoCapitalize="characters"
          defaultValue={product?.sku}
          hint={SKU_HINT}
          error={fieldError(result, "sku")}
        />
        <TextField
          id="product-price"
          name="price"
          label="Price (GBP)"
          required
          inputMode="decimal"
          defaultValue={product?.price}
          hint={PRICE_HINT}
          error={fieldError(result, "priceMinor")}
        />
      </div>
      <TextField
        id="product-name"
        name="name"
        label="Name"
        required
        maxLength={200}
        defaultValue={product?.name}
        error={fieldError(result, "name")}
      />
      <TextAreaField
        id="product-description"
        name="description"
        label="Description"
        maxLength={5000}
        defaultValue={product?.description}
        error={fieldError(result, "description")}
      />
      {isNew ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id="product-initial-stock"
            name="initialStock"
            label="Initial stock"
            required
            inputMode="numeric"
            defaultValue="0"
            error={fieldError(result, "initialStock")}
          />
          <div className="flex items-center gap-2 self-end pb-2">
            <input
              id="product-active"
              name="active"
              type="checkbox"
              defaultChecked
              className="h-4 w-4 rounded border-zinc-300 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
            />
            <label htmlFor="product-active" className="text-sm text-zinc-800">
              Visible on the storefront
            </label>
          </div>
        </div>
      ) : null}
      <SubmitButton
        pending={pending}
        label={isNew ? "Create product" : "Save changes"}
        pendingLabel="Saving…"
      />
    </form>
  );
}
