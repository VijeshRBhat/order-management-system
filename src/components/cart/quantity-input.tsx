"use client";

import { useId } from "react";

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
    "h-9 w-9 rounded-md border border-zinc-300 text-lg leading-none text-zinc-900 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900";

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "text-sm font-medium text-zinc-800"}>
        {label}
      </label>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={buttonClass}
          onClick={() => onChange(clamp(value - 1))}
          disabled={disabled || value <= min}
          aria-label={`Decrease ${label.toLowerCase()}`}
        >
          −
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
          className="h-9 w-16 rounded-md border border-zinc-300 text-center text-sm text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900 aria-invalid:border-red-600 disabled:bg-zinc-100"
        />
        <button
          type="button"
          className={buttonClass}
          onClick={() => onChange(clamp(value + 1))}
          disabled={disabled || value >= max}
          aria-label={`Increase ${label.toLowerCase()}`}
        >
          +
        </button>
      </div>
    </div>
  );
}
