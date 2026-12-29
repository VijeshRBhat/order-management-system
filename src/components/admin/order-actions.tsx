"use client";

import { Ban, CheckCircle2, Loader2, RotateCcw, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { toast } from "sonner";
import { FormMessage, SubmitButton, TextAreaField, fieldError } from "@/components/forms/form-controls";
import { useActionForm } from "@/components/admin/use-action-form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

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
 * Successes are also announced with a toast. After a success the forms are hidden at
 * once, so actions that no longer apply (e.g. fulfil while a refund is in flight) are
 * never offered while the refresh is loading; the page remounts this component (keyed
 * on the order state) with the new set of actions.
 */
export function OrderActions({ fulfil, cancel, refund }: OrderActionsProps) {
  const router = useRouter();
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [settled, setSettled] = useState(false);

  const settle: Settle = (result, successMessage) => {
    setOutcome(result.ok ? { tone: "success", message: successMessage } : { tone: "error", message: result.error });
    if (result.ok) {
      setSettled(true);
      toast.success(successMessage);
    }
    router.refresh();
  };

  if (settled) {
    return outcome ? <FormMessage tone={outcome.tone}>{outcome.message}</FormMessage> : null;
  }

  return (
    <div className="space-y-4">
      {outcome ? <FormMessage tone={outcome.tone}>{outcome.message}</FormMessage> : null}
      {!fulfil && !cancel && !refund ? (
        <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
          No actions are available for this order.
        </p>
      ) : null}
      {fulfil ? (
        <TransitionForm
          action={fulfil}
          settle={settle}
          idPrefix="fulfil"
          icon={CheckCircle2}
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
          icon={Ban}
          label="Cancel order"
          description="Closes the Stripe checkout session (if any) and returns reserved stock. This cannot be undone."
          successMessage="Order cancelled and stock released."
          confirm={{
            title: "Cancel this order?",
            label: "Confirm cancellation",
            pendingLabel: "Cancelling…",
            dismissLabel: "Keep order",
          }}
        />
      ) : null}
      {refund ? <RefundForm refund={refund} settle={settle} /> : null}
    </div>
  );
}

interface ConfirmStep {
  title: string;
  label: string;
  pendingLabel: string;
  dismissLabel: string;
}

function PendingLabel({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return pending ? (
    <>
      <Loader2 aria-hidden="true" className="animate-spin" />
      {pendingLabel}
    </>
  ) : (
    label
  );
}

/**
 * Destructive submit: the button opens a confirmation dialog; confirming submits
 * the surrounding form (so its fields, e.g. the note, are sent with it).
 */
function ConfirmSubmit({
  label,
  description,
  pending,
  confirm,
  icon: Icon,
  formRef,
}: {
  label: string;
  description: string;
  pending: boolean;
  confirm: ConfirmStep;
  icon: LucideIcon;
  formRef: React.RefObject<HTMLFormElement | null>;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" size="lg" disabled={pending} className="h-10 w-full rounded-xl">
          <PendingLabel pending={pending} label={label} pendingLabel={confirm.pendingLabel} />
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <Icon aria-hidden="true" />
          </AlertDialogMedia>
          <AlertDialogTitle>{confirm.title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{confirm.dismissLabel}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => formRef.current?.requestSubmit()}>
            {confirm.label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ActionBlock({
  icon: Icon,
  title,
  description,
  danger = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  danger?: boolean;
}) {
  return (
    <div className="flex gap-3">
      <span
        aria-hidden="true"
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg",
          danger ? "bg-destructive/10 text-destructive" : "bg-success/12 text-success-foreground",
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="space-y-0.5">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function TransitionForm({
  action,
  settle,
  idPrefix,
  icon,
  label,
  description,
  successMessage,
  confirm,
}: {
  action: TransitionAction;
  settle: Settle;
  idPrefix: string;
  icon: LucideIcon;
  label: string;
  description: string;
  successMessage: string;
  confirm?: ConfirmStep;
}) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const { result, pending, onSubmit } = useActionForm(async (prev: unknown, formData: FormData) => {
    const next = await action(prev, formData);
    settle(next, successMessage);
    return next;
  });

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3 rounded-xl border bg-background/50 p-4" aria-label={label}>
      <ActionBlock icon={icon} title={label} description={description} danger={Boolean(confirm)} />
      <TextAreaField
        id={`${idPrefix}-note`}
        name="note"
        label="Note (optional)"
        maxLength={1000}
        hint="Shown in the order timeline."
        error={fieldError(result, "note")}
      />
      {confirm ? (
        <ConfirmSubmit
          label={label}
          description={description}
          pending={pending}
          confirm={confirm}
          icon={icon}
          formRef={formRef}
        />
      ) : (
        <SubmitButton pending={pending} label={label} pendingLabel="Working…" fullWidth />
      )}
    </form>
  );
}

const REFUND_CONFIRM: ConfirmStep = {
  title: "Refund this order in full?",
  label: "Confirm full refund",
  pendingLabel: "Requesting refund…",
  dismissLabel: "Keep payment",
};

const REFUND_DESCRIPTION =
  "Issues a full refund through Stripe. The order is marked refunded once Stripe confirms it.";

/** Refund with a confirmation step: confirming calls Stripe. */
function RefundForm({ refund, settle }: { refund: RefundAction; settle: Settle }) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const [, dispatch, pending] = useActionState(async () => {
    const result = await refund();
    settle(result, "Refund requested, awaiting Stripe confirmation.");
    return result;
  }, null);

  return (
    <form ref={formRef} action={dispatch} className="space-y-3 rounded-xl border bg-background/50 p-4" aria-label="Refund">
      <ActionBlock icon={RotateCcw} title="Refund order" description={REFUND_DESCRIPTION} danger />
      <ConfirmSubmit
        label="Refund order"
        description={REFUND_DESCRIPTION}
        pending={pending}
        confirm={REFUND_CONFIRM}
        icon={RotateCcw}
        formRef={formRef}
      />
    </form>
  );
}
