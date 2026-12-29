"use client";

import { Ban, CreditCard, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";
import type { AbandonOutcome, ResumeCheckoutResult } from "@/domain/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

export interface PendingOrderActionsProps {
  orderId: string;
  resumeCheckout: (orderId: string) => Promise<ActionResult<ResumeCheckoutResult>>;
  cancelOrder: (orderId: string) => Promise<ActionResult<{ outcome: AbandonOutcome }>>;
}

const PAYMENT_IN_PROGRESS = "Your payment is already being processed. This page will update shortly.";
const NO_LONGER_PENDING = "This order is no longer awaiting payment. Showing its latest status.";

/**
 * "Pay now" returns the customer to the order's open Stripe session; "Cancel
 * order" closes that session and releases the reserved stock straight away.
 * The server decides what is still possible; the page refreshes afterwards.
 */
export function PendingOrderActions({ orderId, resumeCheckout, cancelOrder }: PendingOrderActionsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<"pay" | "cancel" | null>(null);

  const run = (kind: "pay" | "cancel", work: () => Promise<void>) => {
    setBusy(kind);
    startTransition(async () => {
      await work();
      setBusy(null);
    });
  };

  const pay = () =>
    run("pay", async () => {
      const result = await resumeCheckout(orderId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      const data = result.data;
      if (data.outcome === "redirect") {
        window.location.assign(data.url);
        return;
      }
      if (data.outcome === "expired") toast.info("This checkout expired, so the order was cancelled.");
      else if (data.outcome === "payment_in_progress") toast.info(PAYMENT_IN_PROGRESS);
      else toast.info(NO_LONGER_PENDING);
      router.refresh();
    });

  const cancel = () =>
    run("cancel", async () => {
      const result = await cancelOrder(orderId);
      if (!result.ok) toast.error(result.error);
      else if (result.data.outcome === "cancelled") toast.success("Order cancelled. The items were released.");
      else if (result.data.outcome === "payment_in_progress") toast.info(PAYMENT_IN_PROGRESS);
      else toast.info(NO_LONGER_PENDING);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Button type="button" size="lg" onClick={pay} disabled={pending} className="h-11 rounded-md px-5">
        {busy === "pay" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CreditCard aria-hidden="true" />}
        {busy === "pay" ? "Opening Stripe…" : "Pay now"}
      </Button>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button type="button" size="lg" variant="outline" disabled={pending} className="h-11 rounded-md px-5">
            {busy === "cancel" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Ban aria-hidden="true" />}
            {busy === "cancel" ? "Cancelling…" : "Cancel order"}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
            <AlertDialogDescription>
              The Stripe checkout is closed and the reserved items go back on sale. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep order</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={cancel}>
              Cancel order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
