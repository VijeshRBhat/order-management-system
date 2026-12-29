import "server-only";
import type { ApplyStripeEventResult, StripeEventAction } from "@/lib/database.types";
import { fromPostgrestError } from "@/lib/errors";
import type { AppSupabaseClient } from "@/lib/supabase/server";

export interface StripeEventApplication {
  eventId: string;
  eventType: string;
  orderId: string | null;
  action: StripeEventAction;
  paymentIntentId?: string | null;
  amountMinor?: number | null;
  currency?: string | null;
}

/** The stripe_events ledger and the atomic apply_stripe_event RPC (service-role client only). */
export class StripeEventRepository {
  constructor(private readonly serviceClient: AppSupabaseClient) {}

  async isProcessed(eventId: string): Promise<boolean> {
    const { data, error } = await this.serviceClient.rpc("is_stripe_event_processed", {
      p_event_id: eventId,
    });
    if (error) throw fromPostgrestError(error, "stripeEvents.isProcessed");
    return data === true;
  }

  async recordedOutcome(eventId: string): Promise<string | null> {
    const { data, error } = await this.serviceClient
      .from("stripe_events")
      .select("outcome")
      .eq("id", eventId)
      .maybeSingle();
    if (error) throw fromPostgrestError(error, "stripeEvents.recordedOutcome");
    return data?.outcome ?? null;
  }

  /** Record the event and transition the order in one transaction. */
  async apply(input: StripeEventApplication): Promise<ApplyStripeEventResult> {
    const { data, error } = await this.serviceClient.rpc("apply_stripe_event", {
      p_event_id: input.eventId,
      p_event_type: input.eventType,
      p_order_id: input.orderId,
      p_action: input.action,
      p_payment_intent_id: input.paymentIntentId ?? null,
      p_amount_minor: input.amountMinor ?? null,
      p_currency: input.currency ?? null,
    });
    if (error) throw fromPostgrestError(error, "stripeEvents.apply");
    return data;
  }
}
