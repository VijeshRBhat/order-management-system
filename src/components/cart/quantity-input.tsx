"use client";

import { Minus, Plus } from "lucide-react";
import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Accessible quantity selector: a labelled number input with − / + buttons.
 * Always reports a whole number clamped to [min, max].
 */
export function QuantityInput({
  value,
  onChange,
  max,
  min = 1,
  label = "Quantity",
  hideLabel = false,
  disabled = false,
  invalid = false,
  describedBy,
}: {
  value: number;
  onChange: (value: number) => void;
  max: number;
  min?: number;
  label?: string;
  hideLabel?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
}) {
  const id = useId();
  const clamp = (n: number) => Math.min(Math.max(Math.trunc(n), min), Math.max(max, min));
  const buttonClass =
    "inline-flex size-10 items-center justify-center text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className={hideLabel ? "sr-only" : "text-sm font-medium text-foreground"}
      >
        {label}
      </label>
      <div
        className={cn(
          "inline-flex w-fit items-center overflow-hidden rounded-md border border-input bg-background transition-colors focus-within:border-foreground/40",
          invalid && "border-destructive ring-3 ring-destructive/15",
          disabled && "opacity-60",
        )}
      >
        <button
          type="button"
          className={buttonClass}
          onClick={() => onChange(clamp(value - 1))}
          disabled={disabled || value <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
        >
          <Minus className="size-4" aria-hidden="true" />
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={1}
          value={value}
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onChange={(event) => {
            const parsed = Number.parseInt(event.target.value, 10);
            onChange(Number.isNaN(parsed) ? min : clamp(parsed));
          }}
          className="h-10 w-12 [appearance:textfield] border-x border-input bg-transparent text-center text-sm font-medium tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          className={buttonClass}
          onClick={() => onChange(clamp(value + 1))}
          disabled={disabled || value >= max}
          aria-label={`Increase ${label.toLowerCase()}`}
        >
          <Plus className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
