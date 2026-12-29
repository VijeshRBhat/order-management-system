import { Clock, CreditCard, PackageCheck, Undo2, XCircle, type LucideIcon } from "lucide-react";
import { formatDateTime } from "@/domain/datetime";
import type { StatusHistoryEntry } from "@/domain/types";
import { ORDER_STATUS_LABELS } from "@/domain/order-status";
import type { OrderStatus, StatusChangeSource } from "@/lib/database.types";
import { cn } from "@/lib/utils";

const SOURCE_LABELS: Record<StatusChangeSource, string> = {
  customer: "Customer",
  admin: "Admin",
  stripe_webhook: "Stripe",
  system: "System",
};

const STATUS_ICONS: Record<OrderStatus, { icon: LucideIcon; tone: string }> = {
  pending_payment: { icon: Clock, tone: "bg-warning/15 text-warning-foreground" },
  paid: { icon: CreditCard, tone: "bg-success/15 text-success-foreground" },
  fulfilled: { icon: PackageCheck, tone: "bg-info/15 text-info-foreground" },
  cancelled: { icon: XCircle, tone: "bg-muted text-muted-foreground" },
  refunded: { icon: Undo2, tone: "bg-brand/12 text-brand" },
};

/** Status changes, oldest first; the latest entry is the current status. */
export function StatusTimeline({
  history,
  showNotes = false,
}: {
  history: StatusHistoryEntry[];
  showNotes?: boolean;
}) {
  if (history.length === 0) {
    return <p className="text-sm text-muted-foreground">No status changes recorded.</p>;
  }

  return (
    <ol className="flex flex-col" aria-label="Order status history">
      {history.map((entry, index) => {
        const { icon: Icon, tone } = STATUS_ICONS[entry.toStatus];
        const last = index === history.length - 1;
        return (
          <li key={entry.id} className="relative flex gap-3 pb-6 last:pb-0">
            {last ? null : (
              <span
                aria-hidden="true"
                className="absolute top-9 bottom-1 left-4 w-px -translate-x-1/2 bg-border"
              />
            )}
            <span
              aria-hidden="true"
              className={cn(
                "relative flex size-8 shrink-0 items-center justify-center rounded-full ring-4 ring-card",
                tone,
                last && "shadow-soft",
              )}
            >
              <Icon className="size-4" />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5 pt-1">
              <p className="text-sm font-medium text-foreground">
                {ORDER_STATUS_LABELS[entry.toStatus]}
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · {SOURCE_LABELS[entry.source]}
                </span>
                {last ? <span className="sr-only"> (current)</span> : null}
              </p>
              <p className="text-xs text-muted-foreground">
                <time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time>
              </p>
              {showNotes && entry.note ? (
                <p className="mt-1 rounded-lg bg-muted px-2.5 py-1.5 text-xs text-foreground/80">
                  {entry.note}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
