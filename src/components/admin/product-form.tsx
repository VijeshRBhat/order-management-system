"use client";

import { FormAlert, SubmitButton, TextAreaField, TextField, fieldError } from "@/components/forms/form-controls";
import { AdminCard } from "@/components/admin/admin-card";
import { SwitchCheckbox } from "@/components/admin/switch-checkbox";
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
 * The fields are grouped into cards but submitted as one form.
 */
export function ProductForm({
  product,
  action,
}: {
  product?: ProductFormValues;
  action: FormAction<string | undefined>;
}) {
  const { result, pending, onSubmit } = useActionForm<string | undefined>(action, {
    successToast: () => "Product saved.",
  });
  const isNew = !product;

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6" aria-label={isNew ? "New product" : "Product details"}>
      <FormAlert result={result} successMessage="Product saved." />
      <AdminCard title="Details" description="What customers see on the storefront.">
        <div className="space-y-5 p-5">
          <TextField
            id="product-name"
            name="name"
            label="Name"
            required
            maxLength={200}
            defaultValue={product?.name}
            error={fieldError(result, "name")}
          />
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
          <TextAreaField
            id="product-description"
            name="description"
            label="Description"
            maxLength={5000}
            defaultValue={product?.description}
            error={fieldError(result, "description")}
          />
        </div>
      </AdminCard>
      <AdminCard
        title={isNew ? "Pricing & stock" : "Pricing"}
        description={isNew ? "Price in GBP and the units you have on hand today." : "Price in GBP."}
      >
        <div className="grid gap-5 p-5 sm:grid-cols-2">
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
          {isNew ? (
            <TextField
              id="product-initial-stock"
              name="initialStock"
              label="Initial stock"
              required
              inputMode="numeric"
              defaultValue="0"
              hint="Recorded as the first stock movement."
              error={fieldError(result, "initialStock")}
            />
          ) : null}
        </div>
      </AdminCard>
      {isNew ? (
        <AdminCard title="Visibility" description="Hidden products cannot be ordered.">
          <div className="p-5">
            <SwitchCheckbox
              id="product-active"
              name="active"
              label="Visible on the storefront"
              description="Customers can find and order this product."
              defaultChecked
            />
          </div>
        </AdminCard>
      ) : null}
      <div className="flex flex-col-reverse items-stretch justify-end gap-3 sm:flex-row sm:items-center">
        {isNew ? (
          <p className="text-sm text-muted-foreground sm:mr-auto">You can add an image once the product is created.</p>
        ) : null}
        <SubmitButton pending={pending} label={isNew ? "Create product" : "Save changes"} pendingLabel="Saving…" />
      </div>
    </form>
  );
}
