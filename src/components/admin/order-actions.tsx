"use client";

import { useActionState, useState } from "react";
import { FormAlert, SubmitButton, TextAreaField, buttonClass, fieldError } from "@/components/forms/form-controls";
import { useActionForm } from "@/components/admin/use-action-form";
import type { ActionResult } from "@/lib/action-result";

type TransitionAction = (prev: unknown, formData: FormData) => Promise<ActionResult>;

/** Server actions bound to the order id; `null` when that transition is not allowed. */
interface OrderActionsProps {
  fulfil: TransitionAction | null;
  cancel: TransitionAction | null;
  refund: (() => Promise<ActionResult<unknown>>) | null;
}

/** Only the transitions the state machine allows for the current status are rendered. */
export function OrderActions({ fulfil, cancel, refund }: OrderActionsProps) {
  if (!fulfil && !cancel && !refund) {
    return <p className="text-sm text-zinc-600">No actions are available for this order.</p>;
  }

  return (
    <div className="space-y-6">
      {fulfil ? (
        <TransitionForm
          action={fulfil}
          idPrefix="fulfil"
          label="Mark as fulfilled"
          description="Confirms the order has been dispatched."
          successMessage="Order marked as fulfilled."
        />
      ) : null}
      {cancel ? (
        <TransitionForm
          action={cancel}
          idPrefix="cancel"
          label="Cancel order"
          description="Closes the Stripe checkout session (if any) and returns reserved stock."
          successMessage="Order cancelled and stock released."
          variant="danger"
        />
      ) : null}
      {refund ? <RefundButton refund={refund} /> : null}
    </div>
  );
}

function TransitionForm({
  action,
  idPrefix,
  label,
  description,
  successMessage,
  variant = "primary",
}: {
  action: TransitionAction;
  idPrefix: string;
  label: string;
  description: string;
  successMessage: string;
  variant?: "primary" | "danger";
}) {
  const { result, pending, onSubmit } = useActionForm(action);

  return (
    <form onSubmit={onSubmit} className="space-y-3" aria-label={label}>
      <p className="text-sm text-zinc-700">{description}</p>
      <FormAlert result={result} successMessage={successMessage} />
      <TextAreaField
        id={`${idPrefix}-note`}
        name="note"
        label="Note (optional)"
        maxLength={1000}
        hint="Shown in the order timeline."
        error={fieldError(result, "note")}
      />
      <SubmitButton pending={pending} label={label} pendingLabel="Working…" variant={variant} />
    </form>
  );
}

/** Two-step refund: the first click asks for confirmation, the second calls Stripe. */
function RefundButton({ refund }: { refund: () => Promise<ActionResult<unknown>> }) {
  const [confirming, setConfirming] = useState(false);
  const [result, dispatch, pending] = useActionState(refund, null);

  return (
    <form action={dispatch} className="space-y-3" aria-label="Refund">
      <p className="text-sm text-zinc-700">
        Issues a full refund through Stripe. The order is marked refunded once Stripe confirms it.
      </p>
      <FormAlert
        result={result}
        successMessage={result?.ok ? "Refund requested, awaiting Stripe confirmation." : undefined}
      />
      {confirming ? (
        <div className="flex flex-wrap gap-3">
          <SubmitButton pending={pending} label="Confirm full refund" pendingLabel="Requesting refund…" variant="danger" />
          <button
            type="button"
            onClick={() => setConfirming(false)}
            disabled={pending}
            className={buttonClass("secondary")}
          >
            Keep payment
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={buttonClass("danger")}>
          Refund order
        </button>
      )}
    </form>
  );
}
