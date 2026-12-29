import { formatDateTime } from "@/domain/datetime";
import type { StripeEventLogEntry } from "@/repositories/admin-order-repository";

/** Webhook events processed for an order, with how each was applied. */
export function StripeEventsTable({ events }: { events: StripeEventLogEntry[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-zinc-600">No Stripe events recorded for this order.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-zinc-200">
      <table className="min-w-full divide-y divide-zinc-200 text-sm">
        <caption className="sr-only">Stripe events</caption>
        <thead className="bg-zinc-50 text-left text-zinc-700">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Processed (UTC)</th>
            <th scope="col" className="px-4 py-2 font-medium">Type</th>
            <th scope="col" className="px-4 py-2 font-medium">Outcome</th>
            <th scope="col" className="px-4 py-2 font-medium">Event ID</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 bg-white">
          {events.map((event) => (
            <tr key={event.id}>
              <td className="px-4 py-2 whitespace-nowrap text-zinc-700">
                <time dateTime={event.processedAt}>
                  {formatDateTime(event.processedAt)}
                </time>
              </td>
              <td className="px-4 py-2 font-mono text-xs">{event.type}</td>
              <td className={`px-4 py-2 ${event.outcome === "conflict" ? "font-medium text-red-700" : ""}`}>
                {event.outcome}
              </td>
              <td className="px-4 py-2 font-mono text-xs break-all text-zinc-700">{event.id}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
