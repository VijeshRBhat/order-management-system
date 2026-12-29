"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/forms/form-controls";
import type { ActionResult } from "@/lib/action-result";

/**
 * Publish or hide a product. Products are never deleted: order lines reference them.
 * `toggle` is the server action bound to the product id and the target state (`!active`).
 */
export function ProductActiveToggle({
  active,
  toggle,
}: {
  active: boolean;
  toggle: () => Promise<ActionResult>;
}) {
  const [result, dispatch, pending] = useActionState(toggle, null);

  return (
    <form action={dispatch} className="space-y-3">
      <p className="text-sm text-zinc-700">
        {active
          ? "This product is visible on the storefront and can be ordered."
          : "This product is hidden from the storefront and cannot be ordered."}
      </p>
      <FormAlert result={result} />
      <SubmitButton
        pending={pending}
        variant="secondary"
        label={active ? "Deactivate product" : "Activate product"}
        pendingLabel="Updating…"
      />
    </form>
  );
}
