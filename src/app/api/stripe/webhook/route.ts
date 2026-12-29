import type Stripe from "stripe";
import { NextResponse } from "next/server";
import { storefrontEnv } from "@/lib/env";
import { getStripe } from "@/lib/stripe/client";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { StripeEventRepository } from "@/repositories/stripe-event-repository";
import { SystemOrderRepository } from "@/repositories/system-order-repository";
import { StripePaymentGateway } from "@/services/payments/stripe-payment-gateway";
import { createDefaultStripeEventHandlers } from "@/services/webhooks/handlers";
import { StripeWebhookProcessor } from "@/services/webhooks/stripe-webhook-processor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Stripe webhook endpoint. Authenticated solely by the Stripe-Signature
 * header (HMAC over the raw body with STRIPE_WEBHOOK_SECRET); the body is
 * read as text because re-serialised JSON would not verify.
 *
 * 400: missing/invalid signature (Stripe will not retry a forged request).
 * 200: processed, including duplicates and ignored types.
 * 500: processing failed; nothing was committed, so Stripe's retry is safe.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    console.warn("[stripe-webhook] rejected request without stripe-signature header");
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  // Misconfiguration throws here and surfaces as a 500, so Stripe keeps retrying
  // until the environment is fixed instead of treating the event as rejected.
  const webhookSecret = storefrontEnv().STRIPE_WEBHOOK_SECRET;
  const stripe = getStripe();
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (error) {
    console.warn("[stripe-webhook] signature verification failed", {
      message: error instanceof Error ? error.message : "unknown error",
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const serviceClient = createServiceRoleClient();
  const gateway = new StripePaymentGateway(stripe);
  const orders = new SystemOrderRepository(serviceClient);
  const processor = new StripeWebhookProcessor(
    new StripeEventRepository(serviceClient),
    gateway,
    createDefaultStripeEventHandlers(orders, gateway),
    orders,
  );

  try {
    const result = await processor.process(event);
    console.info("[stripe-webhook] processed", {
      eventId: event.id,
      type: event.type,
      livemode: event.livemode,
      ...result,
    });
    return NextResponse.json({ received: true, outcome: result.outcome });
  } catch (error) {
    console.error("[stripe-webhook] processing failed", {
      eventId: event.id,
      type: event.type,
      error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
    });
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
