import { cn } from "@/lib/utils";

/** Switch-styled, read-only indicator of whether a product is visible on the storefront. */
export function ActiveBadge({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full py-0.5 pr-2.5 pl-0.5 text-xs font-medium ring-1 ring-inset",
        active ? "bg-success/10 text-success-foreground ring-success/25" : "bg-muted text-muted-foreground ring-border",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-4 w-7 items-center rounded-full transition-colors",
          active ? "bg-success" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "absolute size-3 rounded-full bg-card shadow-sm transition-transform",
            active ? "translate-x-3.5" : "translate-x-0.5",
          )}
        />
      </span>
      {active ? "Active" : "Inactive"}
    </span>
  );
}
