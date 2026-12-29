"use client";

import { FormAlert, SubmitButton, TextField, fieldError } from "@/components/forms/form-controls";
import { useActionForm, type FormAction } from "@/components/admin/use-action-form";

/** Signed stock adjustment with a mandatory reason, recorded in stock_movements. */
export function StockAdjustForm({ action }: { action: FormAction<number> }) {
  const { result, pending, onSubmit } = useActionForm(action, {
    resetOnSuccess: true,
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4" aria-label="Adjust stock">
      <FormAlert
        result={result}
        successMessage={result?.ok ? `Stock updated. On hand is now ${result.data}.` : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <TextField
          id="stock-delta"
          name="delta"
          label="Change"
          required
          inputMode="numeric"
          hint="e.g. 10 to add, -3 to remove."
          error={fieldError(result, "delta")}
        />
        <TextField
          id="stock-reason"
          name="reason"
          label="Reason"
          required
          maxLength={500}
          hint="Recorded in the stock movement log."
          error={fieldError(result, "reason")}
        />
      </div>
      <SubmitButton pending={pending} label="Apply adjustment" pendingLabel="Applying…" />
    </form>
  );
}
