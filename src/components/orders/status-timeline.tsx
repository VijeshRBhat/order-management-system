import { formatDateTime } from "@/domain/datetime";
import type { StatusHistoryEntry } from "@/domain/types";
import { ORDER_STATUS_LABELS } from "@/domain/order-status";
import type { StatusChangeSource } from "@/lib/database.types";

const SOURCE_LABELS: Record<StatusChangeSource, string> = {
  customer: "Customer",
  admin: "Admin",
  stripe_webhook: "Stripe",
  system: "System",
};

export function StatusTimeline({
  history,
  showNotes = false,
}: {
  history: StatusHistoryEntry[];
  showNotes?: boolean;
}) {
  if (history.length === 0) {
    return <p className="text-sm text-zinc-600">No status changes recorded.</p>;
  }

  return (
    <ol className="space-y-3 border-l border-zinc-200 pl-4" aria-label="Order status history">
      {history.map((entry) => (
        <li key={entry.id} className="relative">
          <span
            aria-hidden="true"
            className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-zinc-400"
          />
          <p className="text-sm font-medium text-zinc-900">
            {ORDER_STATUS_LABELS[entry.toStatus]}
            <span className="font-normal text-zinc-600"> · {SOURCE_LABELS[entry.source]}</span>
          </p>
          <p className="text-xs text-zinc-600">
            <time dateTime={entry.createdAt}>
              {formatDateTime(entry.createdAt)}
            </time>
          </p>
          {showNotes && entry.note ? <p className="text-xs text-zinc-700">{entry.note}</p> : null}
        </li>
      ))}
    </ol>
  );
}
