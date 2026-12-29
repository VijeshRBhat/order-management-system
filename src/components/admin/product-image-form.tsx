"use client";

import { FormAlert, SubmitButton, fieldError } from "@/components/forms/form-controls";
import { ProductImage } from "@/components/products/product-image";
import { useActionForm, type FormAction } from "@/components/admin/use-action-form";

/** Upload or replace a product image (JPEG/PNG/WebP, max 5 MB; re-checked on the server). */
export function ProductImageForm({
  productName,
  imageUrl,
  action,
}: {
  productName: string;
  imageUrl: string | null;
  action: FormAction<undefined>;
}) {
  const { result, pending, onSubmit } = useActionForm(action, {
    resetOnSuccess: true,
  });
  const error = fieldError(result, "image");

  return (
    <form onSubmit={onSubmit} className="space-y-4" aria-label="Product image">
      {imageUrl ? (
        <figure className="w-60 space-y-1">
          <ProductImage src={imageUrl} alt={productName} sizes="240px" />
          <figcaption className="text-xs text-zinc-600">Current image</figcaption>
        </figure>
      ) : (
        <p className="text-sm text-zinc-600">No image uploaded yet.</p>
      )}
      {/* A field error is shown (once) next to the input instead of as a form-level alert. */}
      <FormAlert result={error ? null : result} successMessage="Image updated." />
      <div className="space-y-1">
        <label htmlFor="product-image" className="block text-sm font-medium text-zinc-800">
          {imageUrl ? "Replace image" : "Upload image"}
        </label>
        <input
          id="product-image"
          name="image"
          type="file"
          required
          accept="image/jpeg,image/png,image/webp"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "product-image-hint product-image-error" : "product-image-hint"}
          className="block w-full text-sm text-zinc-800 file:mr-3 file:rounded-md file:border file:border-zinc-300 file:bg-white file:px-3 file:py-1.5 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
        />
        <p id="product-image-hint" className="text-xs text-zinc-600">
          JPEG, PNG or WebP, up to 5 MB.
        </p>
        {error ? (
          <p id="product-image-error" role="alert" className="text-sm text-red-700">
            {error}
          </p>
        ) : null}
      </div>
      <SubmitButton pending={pending} label="Upload" pendingLabel="Uploading…" />
    </form>
  );
}
