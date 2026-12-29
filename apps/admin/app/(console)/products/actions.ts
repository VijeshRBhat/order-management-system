"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { idSchema } from "@/domain/ids";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth/session";
import { ValidationError } from "@/lib/errors";
import { parseInput, textField } from "@admin/lib/validation";
import { createAdminProductService } from "@admin/lib/services";
import {
  createProductSchema,
  stockAdjustmentSchema,
  updateProductSchema,
} from "./schemas";

/**
 * Revalidates this (admin) app's cache: list, detail and the dashboard (layout).
 * The storefront is a separate deployment that renders products per request.
 */
function revalidateProduct(productId: string): void {
  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  revalidatePath("/", "layout");
}

export async function createProductAction(
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult<string>> {
  let imageFailed = false;
  const result = await runAction("admin.products.create", async () => {
    const { supabase } = await requireAdmin();
    const image = formData.get("image");
    const file = image instanceof File && image.size > 0 ? image : null;
    if (file) assertImageFile(file);
    const input = parseInput(createProductSchema, {
      sku: textField(formData, "sku"),
      name: textField(formData, "name"),
      description: textField(formData, "description"),
      priceMinor: textField(formData, "price"),
      categoryId: textField(formData, "categoryId"),
      initialStock: textField(formData, "initialStock"),
      active: formData.get("active") === "on",
    });
    const service = createAdminProductService(supabase);
    const productId = await service.create(input);
    if (file) {
      // The product already exists; an upload failure must not hide that, so
      // report it on the product page where the image can be retried.
      try {
        await service.replaceImage(productId, file);
      } catch (error) {
        imageFailed = true;
        console.error("[admin] image upload after create failed", { productId, error });
      }
    }
    revalidateProduct(productId);
    return productId;
  });

  if (result.ok) redirect(`/products/${result.data}?created=1${imageFailed ? "&image=failed" : ""}`);
  return result;
}

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Early check so a bad file is rejected before the product is created. */
function assertImageFile(file: File): void {
  if (!IMAGE_TYPES.has(file.type) || file.size > IMAGE_MAX_BYTES) {
    throw new ValidationError("Choose a JPEG, PNG or WebP image up to 5 MB.", {
      fieldErrors: { image: "Choose a JPEG, PNG or WebP image up to 5 MB." },
    });
  }
}

export async function updateProductAction(
  productId: string,
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  return runAction("admin.products.update", async () => {
    const { supabase } = await requireAdmin();
    const id = parseInput(idSchema, productId);
    const patch = parseInput(updateProductSchema, {
      sku: textField(formData, "sku"),
      name: textField(formData, "name"),
      description: textField(formData, "description"),
      priceMinor: textField(formData, "price"),
      categoryId: textField(formData, "categoryId"),
    });
    await createAdminProductService(supabase).update(id, patch);
    revalidateProduct(id);
    return undefined;
  });
}

export async function setProductActiveAction(
  productId: string,
  active: boolean,
): Promise<ActionResult> {
  return runAction("admin.products.setActive", async () => {
    const { supabase } = await requireAdmin();
    const input = parseInput(z.object({ id: idSchema, active: z.boolean() }), {
      id: productId,
      active,
    });
    await createAdminProductService(supabase).setActive(input.id, input.active);
    revalidateProduct(input.id);
    return undefined;
  });
}

export async function adjustStockAction(
  productId: string,
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult<number>> {
  return runAction("admin.products.adjustStock", async () => {
    const { supabase } = await requireAdmin();
    const id = parseInput(idSchema, productId);
    const input = parseInput(stockAdjustmentSchema, {
      delta: textField(formData, "delta"),
      reason: textField(formData, "reason"),
    });
    const onHand = await createAdminProductService(supabase).adjustStock(
      id,
      input.delta,
      input.reason,
    );
    revalidateProduct(id);
    return onHand;
  });
}

export async function uploadProductImageAction(
  productId: string,
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  return runAction("admin.products.uploadImage", async () => {
    const { supabase } = await requireAdmin();
    const id = parseInput(idSchema, productId);
    const file = formData.get("image");
    if (!(file instanceof File)) {
      throw new ValidationError("Choose an image to upload.", {
        fieldErrors: { image: "Choose an image to upload." },
      });
    }
    await createAdminProductService(supabase).replaceImage(id, file);
    revalidateProduct(id);
    return undefined;
  });
}
