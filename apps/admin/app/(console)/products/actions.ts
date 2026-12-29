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
  const result = await runAction("admin.products.create", async () => {
    const { supabase } = await requireAdmin();
    const input = parseInput(createProductSchema, {
      sku: textField(formData, "sku"),
      name: textField(formData, "name"),
      description: textField(formData, "description"),
      priceMinor: textField(formData, "price"),
      categoryId: textField(formData, "categoryId"),
      initialStock: textField(formData, "initialStock"),
      active: formData.get("active") === "on",
    });
    const productId = await createAdminProductService(supabase).create(input);
    revalidateProduct(productId);
    return productId;
  });

  if (result.ok) redirect(`/products/${result.data}?created=1`);
  return result;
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
