import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { storefrontEnv } from "@/lib/env";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { SystemOrderRepository } from "@/repositories/system-order-repository";
import { ReservationExpiryService } from "@/services/orders/reservation-expiry-service";
import { StripePaymentGateway } from "@/services/payments/stripe-payment-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Reservation-expiry safety net, invoked by Vercel Cron, which sends
 * `Authorization: Bearer <CRON_SECRET>`. Fails closed: any other request
 * (including when CRON_SECRET is not configured) gets 401.
 */
export async function GET(request: Request): Promise<NextResponse> {
  if (!isAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const service = new ReservationExpiryService(
      new SystemOrderRepository(createServiceRoleClient()),
      new StripePaymentGateway(),
    );
    const summary = await service.releaseExpired();
    console.info("[cron] release-expired finished", summary);
    return NextResponse.json(summary);
  } catch (error) {
    console.error("[cron] release-expired failed", {
      error: error instanceof Error ? { name: error.name, message: error.message } : String(error),
    });
    return NextResponse.json({ error: "Release failed" }, { status: 500 });
  }
}

function isAuthorized(header: string | null): boolean {
  if (!header) return false;

  let secret: string;
  try {
    secret = storefrontEnv().CRON_SECRET;
  } catch {
    console.error("[cron] server environment is not configured; rejecting request");
    return false;
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
