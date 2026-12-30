"use server";

import { z } from "zod";
import { idSchema } from "@/domain/ids";
import { CART_LIMITS } from "@/domain/cart-limits";
import type { AbandonOutcome, ResumeCheckoutResult } from "@/domain/types";
import { runAction, type ActionResult } from "@/lib/action-result";
import { requireUser, type AuthContext } from "@/lib/auth/session";
import { serverEnv } from "@/lib/env";
import { ValidationError } from "@/lib/errors";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { CatalogRepository } from "@/repositories/catalog-repository";
import { CustomerOrderRepository } from "@/repositories/customer-order-repository";
import { SystemOrderRepository } from "@/repositories/system-order-repository";
import { CheckoutService } from "@/services/checkout/checkout-service";
import { StripePaymentGateway } from "@/services/payments/stripe-payment-gateway";

const QUANTITY_MESSAGE = `Quantities must be whole numbers between 1 and ${CART_LIMITS.maxQuantityPerLine}.`;

// Every rule carries a customer-facing message: zod's defaults ("Too big: expected number to be <=100")
// must never reach the storefront.
const checkoutLinesSchema = z
  .array(
    z.object({
      productId: z.guid("An item in your cart is no longer available. Please remove it."),
      quantity: z
        .number(QUANTITY_MESSAGE)
        .int(QUANTITY_MESSAGE)
        .min(1, QUANTITY_MESSAGE)
        .max(CART_LIMITS.maxQuantityPerLine, QUANTITY_MESSAGE),
    }, "Your cart is invalid. Please refresh the page and try again."),
    "Your cart is invalid. Please refresh the page and try again.",
  )
  .min(1, "Your cart is empty.")
  .max(CART_LIMITS.maxLines, `A cart can hold at most ${CART_LIMITS.maxLines} different products.`);

function checkoutService({ supabase }: AuthContext): CheckoutService {
  return new CheckoutService(
    new CatalogRepository(supabase),
    new CustomerOrderRepository(supabase),
    new SystemOrderRepository(createServiceRoleClient()),
    new StripePaymentGateway(),
    serverEnv().NEXT_PUBLIC_SITE_URL,
  );
}

/** Reserve stock and open a Stripe Checkout session. The client redirects to `url`. */
export async function startCheckoutAction(lines: unknown): Promise<ActionResult<{ url: string }>> {
  return runAction("startCheckout", async () => {
    const parsed = checkoutLinesSchema.safeParse(lines);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "Your cart is invalid.");
    }
    const ctx = await requireUser();
    const { url } = await checkoutService(ctx).startCheckout(ctx.user, parsed.data);
    return { url };
  });
}

/** Release the reservation of an order whose Stripe Checkout the customer left. */
export async function abandonCheckoutAction(
  orderId: unknown,
): Promise<ActionResult<{ outcome: AbandonOutcome }>> {
  return runAction("abandonCheckout", async () => {
    const parsed = idSchema.safeParse(orderId);
    if (!parsed.success) throw new ValidationError("Invalid order reference.");
    const ctx = await requireUser();
    const outcome = await checkoutService(ctx).abandonCheckout(ctx.user, parsed.data);
    return { outcome };
  });
}

/** "Try again" after a declined card: a fresh checkout for the same items. */
export async function retryCheckoutAction(orderId: unknown): Promise<ActionResult<{ url: string }>> {
  return runAction("retryCheckout", async () => {
    const parsed = idSchema.safeParse(orderId);
    if (!parsed.success) throw new ValidationError("Invalid order reference.");
    const ctx = await requireUser();
    const { url } = await checkoutService(ctx).retryCheckout(ctx.user, parsed.data);
    return { url };
  });
}

/** "Pay now" on a pending order: the client redirects to the returned Stripe URL. */
export async function resumeCheckoutAction(
  orderId: unknown,
): Promise<ActionResult<ResumeCheckoutResult>> {
  return runAction("resumeCheckout", async () => {
    const parsed = idSchema.safeParse(orderId);
    if (!parsed.success) throw new ValidationError("Invalid order reference.");
    const ctx = await requireUser();
    return checkoutService(ctx).resumeCheckout(ctx.user, parsed.data);
  });
}
