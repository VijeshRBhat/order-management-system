import "server-only";
import { DomainError, ValidationError } from "@/lib/errors";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/public-env";
import type { AppSupabaseClient } from "@/lib/supabase/server";

const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;

type ImageType = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

/** Object storage for product images (Interface Segregation: upload + remove only). */
export interface ImageStorage {
  /** Validates and stores the image; returns its storage path. */
  upload(productId: string, file: File): Promise<string>;
  remove(path: string): Promise<void>;
}

/**
 * Identify the image format from its leading bytes. The browser-supplied
 * File.type is not trusted: it is only accepted when the content agrees.
 */
function sniffImageType(bytes: Uint8Array): ImageType | null {
  const startsWith = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (startsWith([0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { mime: "image/png", ext: "png" };
  }
  // "RIFF" .... "WEBP"
  if (startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

/**
 * Supabase Storage implementation. Uses the caller's user-scoped client, so
 * storage RLS (admin-only writes on the product-images bucket) is enforced.
 */
export class SupabaseProductImageStorage implements ImageStorage {
  constructor(private readonly client: AppSupabaseClient) {}

  async upload(productId: string, file: File): Promise<string> {
    if (file.size === 0) throw this.invalid("Choose an image to upload.");
    if (file.size > MAX_PRODUCT_IMAGE_BYTES) throw this.invalid("Images must be 5 MB or smaller.");

    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImageType(bytes);
    if (!type || (file.type && file.type !== type.mime)) {
      throw this.invalid("Images must be JPEG, PNG or WebP.");
    }

    const path = `${productId}/${crypto.randomUUID()}.${type.ext}`;
    const { error } = await this.client.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(path, bytes, { contentType: type.mime, upsert: false, cacheControl: "31536000" });

    if (error) {
      console.error("[storage] product image upload failed", { productId, message: error.message });
      throw new DomainError("unexpected", "The image could not be uploaded. Please try again.");
    }
    return path;
  }

  async remove(path: string): Promise<void> {
    const { error } = await this.client.storage.from(PRODUCT_IMAGES_BUCKET).remove([path]);
    if (error) throw new Error(`Failed to remove ${path}: ${error.message}`);
  }

  private invalid(message: string): ValidationError {
    return new ValidationError(message, { fieldErrors: { image: message } });
  }
}
