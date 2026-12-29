import { Webhook } from "lucide-react";
import { formatDateTime } from "@/domain/datetime";
import type { StripeEventOutcome } from "@/lib/database.types";
import type { StripeEventLogEntry } from "@/repositories/admin-order-repository";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const OUTCOME_STYLES: Record<StripeEventOutcome, string> = {
  applied: "bg-success/12 text-success-foreground",
  noop: "bg-muted text-muted-foreground",
  ignored: "bg-muted text-muted-foreground",
  conflict: "bg-destructive/10 text-destructive",
};

const HEAD = "text-xs font-medium tracking-wide text-muted-foreground uppercase";

/** Webhook events processed for an order, with how each was applied. */
export function StripeEventsTable({ events }: { events: StripeEventLogEntry[] }) {
  if (events.length === 0) {
    return (
      <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground">
        <Webhook aria-hidden="true" className="size-4" />
        No Stripe events recorded for this order.
      </p>
    );
  }

  return (
    <Table>
      <caption className="sr-only">Stripe events</caption>
      <TableHeader className="bg-muted/40">
        <TableRow className="hover:bg-transparent">
          <TableHead scope="col" className={cn(HEAD, "pl-5")}>Processed (UTC)</TableHead>
          <TableHead scope="col" className={HEAD}>Type</TableHead>
          <TableHead scope="col" className={HEAD}>Outcome</TableHead>
          <TableHead scope="col" className={cn(HEAD, "pr-5")}>Event ID</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {events.map((event) => (
          <TableRow key={event.id}>
            <TableCell className="py-2.5 pl-5 text-muted-foreground">
              <time dateTime={event.processedAt}>{formatDateTime(event.processedAt)}</time>
            </TableCell>
            <TableCell className="py-2.5 font-mono text-xs">{event.type}</TableCell>
            <TableCell className="py-2.5">
              <span
                className={cn(
                  "inline-flex rounded-full px-2 py-0.5 text-xs font-medium",
                  OUTCOME_STYLES[event.outcome],
                )}
              >
                {event.outcome}
              </span>
            </TableCell>
            <TableCell className="py-2.5 pr-5 font-mono text-xs text-muted-foreground">{event.id}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
