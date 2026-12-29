import "server-only";
import Stripe from "stripe";
import { serverEnv } from "@/lib/env";

let stripe: Stripe | undefined;

/** Server-only Stripe SDK instance (test-mode secret key). */
export function getStripe(): Stripe {
  if (!stripe) {
    stripe = new Stripe(serverEnv().STRIPE_SECRET_KEY, {
      appInfo: { name: "order-management-system" },
      maxNetworkRetries: 2,
    });
  }
  return stripe;
}
