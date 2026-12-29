"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { FormMessage, SubmitButton, TextAreaField, buttonClass, fieldError } from "@/components/forms/form-controls";
import { useActionForm } from "@/components/admin/use-action-form";
import type { ActionResult } from "@/lib/action-result";

type TransitionAction = (prev: unknown, formData: FormData) => Promise<ActionResult>;
type RefundAction = () => Promise<ActionResult<unknown>>;

/** Server actions bound to the order id; `null` when that transition is not allowed. */
interface OrderActionsProps {
  fulfil: TransitionAction | null;
  cancel: TransitionAction | null;
  refund: RefundAction | null;
}

interface Outcome {
  tone: "error" | "success";
  message: string;
}

/** Called with every action result, together with the message to show on success. */
type Settle = (result: ActionResult<unknown>, successMessage: string) => void;

/**
 * Only the transitions the state machine allows for the current status are rendered.
 * After every result — success or failure — the page is refreshed so the header and
 * the available actions reflect the order's current state. The outcome message lives
 * here, so it stays visible even when the form that produced it is no longer offered.
 */
export function OrderActions({ fulfil, cancel, refund }: OrderActionsProps) {
  const router = useRouter();
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const settle: Settle = (result, successMessage) => {
    setOutcome(result.ok ? { tone: "success", message: successMessage } : { tone: "error", message: result.error });
    router.refresh();
  };

  return (
    <div className="space-y-6">
      {outcome ? <FormMessage tone={outcome.tone}>{outcome.message}</FormMessage> : null}
      {!fulfil && !cancel && !refund ? (
        <p className="text-sm text-zinc-600">No actions are available for this order.</p>
      ) : null}
      {fulfil ? (
        <TransitionForm
          action={fulfil}
          settle={settle}
          idPrefix="fulfil"
          label="Mark as fulfilled"
          description="Confirms the order has been dispatched."
          successMessage="Order marked as fulfilled."
        />
      ) : null}
      {cancel ? (
        <TransitionForm
          action={cancel}
          settle={settle}
          idPrefix="cancel"
          label="Cancel order"
          description="Closes the Stripe checkout session (if any) and returns reserved stock. This cannot be undone."
          successMessage="Order cancelled and stock released."
          confirm={{ label: "Confirm cancellation", pendingLabel: "Cancelling…", dismissLabel: "Keep order" }}
        />
      ) : null}
      {refund ? <RefundForm refund={refund} settle={settle} /> : null}
    </div>
  );
}

interface ConfirmStep {
  label: string;
  pendingLabel: string;
  dismissLabel: string;
}

/** Destructive submit: the first click asks for confirmation, the second submits. */
function ConfirmSubmit({ label, pending, confirm }: { label: string; pending: boolean; confirm: ConfirmStep }) {
  const [confirming, setConfirming] = useState(false);

  return confirming ? (
    <div className="flex flex-wrap gap-3">
      <SubmitButton pending={pending} label={confirm.label} pendingLabel={confirm.pendingLabel} variant="danger" />
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={pending}
        className={buttonClass("secondary")}
      >
        {confirm.dismissLabel}
      </button>
    </div>
  ) : (
    <button type="button" onClick={() => setConfirming(true)} className={buttonClass("danger")}>
      {label}
    </button>
  );
}

function TransitionForm({
  action,
  settle,
  idPrefix,
  label,
  description,
  successMessage,
  confirm,
}: {
  action: TransitionAction;
  settle: Settle;
  idPrefix: string;
  label: string;
  description: string;
  successMessage: string;
  confirm?: ConfirmStep;
}) {
  const { result, pending, onSubmit } = useActionForm(async (prev: unknown, formData: FormData) => {
    const next = await action(prev, formData);
    settle(next, successMessage);
    return next;
  });

  return (
    <form onSubmit={onSubmit} className="space-y-3" aria-label={label}>
      <p className="text-sm text-zinc-700">{description}</p>
      <TextAreaField
        id={`${idPrefix}-note`}
        name="note"
        label="Note (optional)"
        maxLength={1000}
        hint="Shown in the order timeline."
        error={fieldError(result, "note")}
      />
      {confirm ? (
        <ConfirmSubmit label={label} pending={pending} confirm={confirm} />
      ) : (
        <SubmitButton pending={pending} label={label} pendingLabel="Working…" />
      )}
    </form>
  );
}

const REFUND_CONFIRM: ConfirmStep = {
  label: "Confirm full refund",
  pendingLabel: "Requesting refund…",
  dismissLabel: "Keep payment",
};

/** Two-step refund: the first click asks for confirmation, the second calls Stripe. */
function RefundForm({ refund, settle }: { refund: RefundAction; settle: Settle }) {
  const [, dispatch, pending] = useActionState(async () => {
    const result = await refund();
    settle(result, "Refund requested, awaiting Stripe confirmation.");
    return result;
  }, null);

  return (
    <form action={dispatch} className="space-y-3" aria-label="Refund">
      <p className="text-sm text-zinc-700">
        Issues a full refund through Stripe. The order is marked refunded once Stripe confirms it.
      </p>
      <ConfirmSubmit label="Refund order" pending={pending} confirm={REFUND_CONFIRM} />
    </form>
  );
}
