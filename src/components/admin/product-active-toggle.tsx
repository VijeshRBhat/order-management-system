"use client";

import { Eye, EyeOff } from "lucide-react";
import { useActionState } from "react";
import { toast } from "sonner";
import { FormAlert, SubmitButton } from "@/components/forms/form-controls";
import { ActiveBadge } from "@/components/admin/active-badge";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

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
  const [result, dispatch, pending] = useActionState(async () => {
    const next = await toggle();
    if (next.ok) toast.success(active ? "Product hidden from the storefront." : "Product is now live on the storefront.");
    return next;
  }, null);
  const Icon = active ? Eye : EyeOff;

  return (
    <form action={dispatch} className="space-y-4">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-xl",
            active ? "bg-success/12 text-success-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon className="size-4" />
        </span>
        <div className="space-y-1.5">
          <ActiveBadge active={active} />
          <p className="text-sm text-muted-foreground">
            {active
              ? "This product is visible on the storefront and can be ordered."
              : "This product is hidden from the storefront and cannot be ordered."}
          </p>
        </div>
      </div>
      <FormAlert result={result} />
      <SubmitButton
        pending={pending}
        variant="secondary"
        fullWidth
        label={active ? "Deactivate product" : "Activate product"}
        pendingLabel="Updating…"
      />
    </form>
  );
}
