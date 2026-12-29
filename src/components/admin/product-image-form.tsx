"use client";

import { ImageIcon, UploadCloud } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { FormAlert, SubmitButton, fieldError } from "@/components/forms/form-controls";
import { useActionForm, type FormAction } from "@/components/admin/use-action-form";
import { cn } from "@/lib/utils";

const ACCEPT = "image/jpeg,image/png,image/webp";

/**
 * Upload or replace a product image (JPEG/PNG/WebP, max 5 MB; re-checked on the server).
 * The file input stays a real, labelled <input type="file">; the drop zone around it
 * only adds drag-and-drop and a local preview of the chosen file.
 */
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
    successToast: () => "Image updated.",
  });
  const error = fieldError(result, "image");
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [chosen, setChosen] = useState<{ name: string; previewUrl: string } | null>(null);

  // Release the object URL of the previous preview.
  useEffect(() => () => {
    if (chosen) URL.revokeObjectURL(chosen.previewUrl);
  }, [chosen]);

  // A successful upload resets the form, so drop the local preview too.
  useEffect(() => {
    if (result?.ok) setChosen(null);
  }, [result]);

  function showFile(file: File | undefined): void {
    setChosen(file ? { name: file.name, previewUrl: URL.createObjectURL(file) } : null);
  }

  function onChange(event: ChangeEvent<HTMLInputElement>): void {
    showFile(event.currentTarget.files?.[0]);
  }

  function onDrop(event: DragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setDragging(false);
    const input = inputRef.current;
    if (!input || event.dataTransfer.files.length === 0) return;
    input.files = event.dataTransfer.files;
    showFile(input.files[0]);
  }

  const previewSrc = chosen?.previewUrl ?? imageUrl;

  return (
    <form onSubmit={onSubmit} className="space-y-4" aria-label="Product image">
      <figure className="space-y-2">
        <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-muted ring-1 ring-foreground/5">
          {previewSrc ? (
            <Image
              src={previewSrc}
              alt={chosen ? `Preview of ${chosen.name}` : productName}
              fill
              sizes="(min-width: 1024px) 320px, 100vw"
              unoptimized
              className="object-cover"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
              <ImageIcon aria-hidden="true" className="size-6" />
              No image uploaded yet.
            </div>
          )}
        </div>
        <figcaption className="text-xs text-muted-foreground">
          {chosen ? <>Preview of {chosen.name} (not uploaded yet)</> : imageUrl ? "Current image" : null}
        </figcaption>
      </figure>
      {/* A field error is shown (once) next to the input instead of as a form-level alert. */}
      <FormAlert result={error ? null : result} successMessage="Image updated." />
      <div className="space-y-1.5">
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            "relative flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50",
            dragging ? "border-brand bg-brand/5" : "border-border hover:border-muted-foreground/40 hover:bg-muted/40",
            error && "border-destructive/60",
          )}
        >
          <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-muted text-muted-foreground">
            <UploadCloud className="size-5" />
          </span>
          <label htmlFor="product-image" className="cursor-pointer text-sm font-medium">
            {imageUrl ? "Replace image" : "Upload image"}
            <span className="block text-xs font-normal text-muted-foreground">
              Drop a file here or click to browse
            </span>
          </label>
          <input
            ref={inputRef}
            id="product-image"
            name="image"
            type="file"
            required
            accept={ACCEPT}
            onChange={onChange}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "product-image-hint product-image-error" : "product-image-hint"}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </div>
        <p id="product-image-hint" className="text-xs text-muted-foreground">
          JPEG, PNG or WebP, up to 5 MB.
        </p>
        {error ? (
          <p id="product-image-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
      <SubmitButton pending={pending} label="Upload" pendingLabel="Uploading…" fullWidth />
    </form>
  );
}
