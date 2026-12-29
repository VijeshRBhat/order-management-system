import "server-only";
import { InvalidTransitionError } from "@/lib/errors";
import type { SystemOrderRef, SystemOrderRepository } from "@/repositories/system-order-repository";
import type { PaymentGateway } from "@/services/payments/payment-gateway";

export interface ReservationExpirySummary {
  scanned: number;
  /** Released, including orders whose completed payment failed or was refunded. */
  cancelled: number;
  /** Already cancelled (e.g. by checkout.session.expired) by the time we got there. */
  alreadyCancelled: number;
  /** Stripe session is complete and its payment succeeded or is still processing: the webhook will mark it paid. */
  skippedPaymentComplete: number;
  /** Order left pending_payment between the scan and the cancel (e.g. it was paid). */
  skippedStateChanged: number;
  failed: string[];
}

type Outcome = "cancelled" | "already_cancelled" | "payment_complete" | "state_changed";

const BATCH_LIMIT = 50;
const CONCURRENCY = 5;

/**
 * Safety net that releases reservations whose window has passed but whose
 * order is still pending_payment (e.g. a missed checkout.session.expired
 * webhook). Each order's Stripe session is closed before the order is
 * cancelled, so nobody can pay for stock that has been released.
 *
 * Orders that must stay pending (payment landing) or whose release failed
 * are deferred, so the next run scans never-checked orders before them and a
 * backlog of such orders cannot block newer expired reservations.
 */
export class ReservationExpiryService {
  constructor(
    private readonly orders: SystemOrderRepository,
    private readonly gateway: PaymentGateway,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async releaseExpired(): Promise<ReservationExpirySummary> {
    const orders = await this.orders.findExpiredPending(this.now(), BATCH_LIMIT);
    const summary: ReservationExpirySummary = {
      scanned: orders.length,
      cancelled: 0,
      alreadyCancelled: 0,
      skippedPaymentComplete: 0,
      skippedStateChanged: 0,
      failed: [],
    };
    const deferred: string[] = [];

    for (let i = 0; i < orders.length; i += CONCURRENCY) {
      const batch = orders.slice(i, i + CONCURRENCY);
      const results = await Promise.allSettled(batch.map((order) => this.release(order)));

      results.forEach((result, index) => {
        const orderId = batch[index].id;
        if (result.status === "rejected") {
          console.error("[cron] failed to release expired reservation", {
            orderId,
            error: result.reason instanceof Error ? result.reason.message : String(result.reason),
          });
          summary.failed.push(orderId);
          deferred.push(orderId);
          return;
        }
        if (result.value === "payment_complete") deferred.push(orderId);
        this.tally(summary, result.value);
      });
    }

    if (deferred.length > 0) await this.orders.deferExpiryCheck(deferred);
    return summary;
  }

  private async release(order: SystemOrderRef): Promise<Outcome> {
    if (order.stripeCheckoutSessionId) {
      const result = await this.gateway.expireCheckoutSession(order.stripeCheckoutSessionId);
      if (result === "already_complete") return this.settleCompleted(order, order.stripeCheckoutSessionId);
    }
    return this.cancel(order.id, "Reservation expired");
  }

  /**
   * A complete session does not mean the order will be paid: a delayed
   * payment can fail and a payment can be refunded before the paid webhook
   * is applied. Those orders are released; the rest are left to the webhook.
   */
  private async settleCompleted(order: SystemOrderRef, sessionId: string): Promise<Outcome> {
    const payment = await this.gateway.getCompletedPayment(sessionId);
    switch (payment.status) {
      case "failed":
        return this.cancel(order.id, "Reservation expired; payment failed");
      case "refunded":
        return this.cancel(
          order.id,
          "Reservation expired; payment was refunded",
          payment.paymentIntentId ?? undefined,
        );
      case "succeeded":
        console.warn("[cron] session paid but order still pending; check webhook delivery", {
          orderId: order.id,
          paymentIntentId: payment.paymentIntentId,
        });
        return "payment_complete";
      case "processing":
        return "payment_complete";
    }
  }

  private async cancel(orderId: string, note: string, refundedPaymentIntentId?: string): Promise<Outcome> {
    try {
      const result = await this.orders.cancel(orderId, note, refundedPaymentIntentId);
      return result === "noop" ? "already_cancelled" : "cancelled";
    } catch (error) {
      if (error instanceof InvalidTransitionError) return "state_changed";
      throw error;
    }
  }

  private tally(summary: ReservationExpirySummary, outcome: Outcome): void {
    switch (outcome) {
      case "cancelled":
        summary.cancelled += 1;
        break;
      case "already_cancelled":
        summary.alreadyCancelled += 1;
        break;
      case "payment_complete":
        summary.skippedPaymentComplete += 1;
        break;
      case "state_changed":
        summary.skippedStateChanged += 1;
        break;
    }
  }
}
