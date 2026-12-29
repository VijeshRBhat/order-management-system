"use client";

import { useRef } from "react";
import { FormAlert, SubmitButton, TextField, fieldError } from "@/components/forms/form-controls";
import { useActionForm, type FormAction } from "@/components/admin/use-action-form";
import { Button } from "@/components/ui/button";

const QUICK_STEPS = [-10, -1, 1, 10] as const;

/**
 * Signed stock adjustment with a mandatory reason, recorded in stock_movements.
 * The quick buttons add to whatever is typed in the change field.
 */
export function StockAdjustForm({ action }: { action: FormAction<number> }) {
  const { result, pending, onSubmit } = useActionForm(action, {
    resetOnSuccess: true,
    successToast: (onHand) => `Stock updated. On hand is now ${onHand}.`,
  });
  const formRef = useRef<HTMLFormElement>(null);

  function step(by: number): void {
    const input = formRef.current?.elements.namedItem("delta");
    if (!(input instanceof HTMLInputElement)) return;
    const current = Number.parseInt(input.value, 10);
    input.value = String((Number.isNaN(current) ? 0 : current) + by);
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-4" aria-label="Adjust stock">
      <FormAlert
        result={result}
        successMessage={result?.ok ? `Stock updated. On hand is now ${result.data}.` : undefined}
      />
      <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
        <div className="space-y-2">
          <TextField
            id="stock-delta"
            name="delta"
            label="Change"
            required
            inputMode="numeric"
            hint="e.g. 10 to add, -3 to remove."
            error={fieldError(result, "delta")}
          />
          <div role="group" aria-label="Quick adjust" className="grid grid-cols-4 gap-1">
            {QUICK_STEPS.map((by) => (
              <Button
                key={by}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => step(by)}
                aria-label={by > 0 ? `Add ${by}` : `Remove ${-by}`}
                className="tabular-nums"
              >
                {by > 0 ? `+${by}` : `−${-by}`}
              </Button>
            ))}
          </div>
        </div>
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
      <div className="flex justify-end">
        <SubmitButton pending={pending} label="Apply adjustment" pendingLabel="Applying…" />
      </div>
    </form>
  );
}
