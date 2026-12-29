"use client";

import { ImageIcon, UploadCloud } from "lucide-react";
import Image from "next/image";
import { useEffect, useState, type ChangeEvent } from "react";

const ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * Optional image picker for the "New product" form: a labelled file input
 * (submitted as `image` with the rest of the form) plus a local preview.
 * Type and size are re-checked on the server.
 */
export function NewProductImageField({ error }: { error?: string }) {
  const [preview, setPreview] = useState<{ name: string; url: string } | null>(null);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  function onChange(event: ChangeEvent<HTMLInputElement>): void {
    const file = event.currentTarget.files?.[0];
    setPreview(file && file.type.startsWith("image/") ? { name: file.name, url: URL.createObjectURL(file) } : null);
  }

  return (
    <div className="grid gap-5 p-5 sm:grid-cols-[160px_1fr] sm:items-center">
      <div className="relative aspect-square w-full max-w-40 overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/5">
        {preview ? (
          <Image src={preview.url} alt={`Preview of ${preview.name}`} fill sizes="160px" unoptimized className="object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
            <ImageIcon aria-hidden="true" className="size-5" />
            No image
          </div>
        )}
      </div>
      <div className="space-y-1.5">
        <div className="relative flex items-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 transition-colors hover:bg-muted/40 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50">
          <UploadCloud aria-hidden="true" className="size-5 text-muted-foreground" />
          <label htmlFor="new-product-image" className="cursor-pointer text-sm font-medium">
            {preview ? preview.name : "Choose an image"}
            <span className="block text-xs font-normal text-muted-foreground">Optional. You can also add one later.</span>
          </label>
          <input
            id="new-product-image"
            name="image"
            type="file"
            accept={ACCEPT}
            onChange={onChange}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "new-product-image-hint new-product-image-error" : "new-product-image-hint"}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </div>
        <p id="new-product-image-hint" className="text-xs text-muted-foreground">
          JPEG, PNG or WebP, up to 5 MB.
        </p>
        {error ? (
          <p id="new-product-image-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
