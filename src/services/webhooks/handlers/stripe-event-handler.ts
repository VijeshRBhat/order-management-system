import type Stripe from "stripe";
import { isId } from "@/domain/ids";
import type { StripeEventAction } from "@/lib/database.types";

/** What a verified Stripe event means for our order, before it is applied. */
export interface ResolvedEventAction {
  orderId: string | null;
  action: StripeEventAction;
  paymentIntentId?: string;
  amountMinor?: number;
  currency?: string;
}

/**
 * Translates one or more Stripe event types into a ResolvedEventAction.
 * New event types are supported by adding a handler, not by editing the
 * processor (open/closed).
 */
export interface StripeEventHandler {
  readonly eventTypes: readonly Stripe.Event.Type[];
  resolve(event: Stripe.Event): Promise<ResolvedEventAction>;
}

type EventOfType<T extends Stripe.Event.Type> = Extract<Stripe.Event, { type: T }>;

/**
 * Base class that narrows the generic Stripe.Event to the subscribed types so
 * subclasses work with the precise payload type from the SDK.
 */
export abstract class TypedStripeEventHandler<T extends Stripe.Event.Type>
  implements StripeEventHandler
{
  constructor(readonly eventTypes: readonly T[]) {}

  resolve(event: Stripe.Event): Promise<ResolvedEventAction> {
    if (!this.accepts(event)) {
      throw new Error(`${this.constructor.name} cannot handle ${event.type}`);
    }
    return this.handle(event);
  }

  protected abstract handle(event: EventOfType<T>): Promise<ResolvedEventAction>;

  private accepts(event: Stripe.Event): event is EventOfType<T> {
    return (this.eventTypes as readonly Stripe.Event.Type[]).includes(event.type);
  }
}

export const NO_ACTION: ResolvedEventAction = { orderId: null, action: "none" };

/**
 * Order ids arrive in Stripe metadata we wrote ourselves, but are still
 * validated: a malformed value would make the uuid-typed RPC fail on every
 * retry. Invalid ids resolve to null, which apply_stripe_event records as ignored.
 */
export function parseOrderId(...candidates: (string | null | undefined)[]): string | null {
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (isId(candidate)) return candidate;
    console.warn("[stripe-webhook] ignoring malformed order id in Stripe payload");
  }
  return null;
}

/** Stripe expandable fields are either an id or the expanded object. */
export function expandableId(value: string | { id: string } | null | undefined): string | undefined {
  if (!value) return undefined;
  return typeof value === "string" ? value : value.id;
}
