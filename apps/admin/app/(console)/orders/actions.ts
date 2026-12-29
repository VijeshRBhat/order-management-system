"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { idSchema } from "@/domain/ids";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireAdmin } from "@/lib/auth/session";
import { optionalNoteSchema, parseInput, textField } from "@admin/lib/validation";
import { createAdminOrderService } from "@admin/lib/services";
import type { RefundRequestOutcome } from "@/services/admin/admin-order-service";

const noteFormSchema = z.object({ note: optionalNoteSchema });

/**
 * Revalidates this (admin) app's cache only. The storefront is a separate
 * deployment whose pages render dynamically per request, so it needs no purge.
 */
function revalidateOrder(orderId: string): void {
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
}

export async function fulfilOrderAction(
  orderId: string,
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  return runAction("admin.orders.fulfil", async () => {
    const { supabase } = await requireAdmin();
    const id = parseInput(idSchema, orderId);
    const { note } = parseInput(noteFormSchema, { note: textField(formData, "note") });
    await createAdminOrderService(supabase).fulfil(id, note);
    revalidateOrder(id);
    return undefined;
  });
}

export async function cancelOrderAction(
  orderId: string,
  _prev: unknown,
  formData: FormData,
): Promise<ActionResult> {
  return runAction("admin.orders.cancel", async () => {
    const { supabase } = await requireAdmin();
    const id = parseInput(idSchema, orderId);
    const { note } = parseInput(noteFormSchema, { note: textField(formData, "note") });
    await createAdminOrderService(supabase).cancel(id, note);
    revalidateOrder(id);
    revalidatePath("/", "layout");
    return undefined;
  });
}

export async function refundOrderAction(
  orderId: string,
): Promise<ActionResult<RefundRequestOutcome>> {
  return runAction("admin.orders.refund", async () => {
    const { supabase } = await requireAdmin();
    const id = parseInput(idSchema, orderId);
    const outcome = await createAdminOrderService(supabase).refund(id);
    revalidateOrder(id);
    return outcome;
  });
}
