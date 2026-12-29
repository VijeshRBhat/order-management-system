import { History } from "lucide-react";
import Link from "next/link";
import { formatDateTime } from "@/domain/datetime";
import { isId } from "@/domain/ids";
import type { StockMovementReason } from "@/lib/database.types";
import type { StockMovement } from "@/repositories/admin-product-repository";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const REASON_LABELS: Record<StockMovementReason, string> = {
  initial_stock: "Initial stock",
  admin_adjustment: "Admin adjustment",
  order_reserved: "Reserved by order",
  order_released: "Released by order",
};

const HEAD = "text-xs font-medium tracking-wide text-muted-foreground uppercase";

function isOrderMovement(reason: StockMovementReason): boolean {
  return reason === "order_reserved" || reason === "order_released";
}

/** Recent entries from the append-only stock movement log. */
export function StockMovementsTable({ movements }: { movements: StockMovement[] }) {
  if (movements.length === 0) {
    return (
      <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted-foreground">
        <History aria-hidden="true" className="size-4" />
        No stock movements recorded.
      </p>
    );
  }

  return (
    <Table>
      <caption className="sr-only">Recent stock movements</caption>
      <TableHeader className="bg-muted/40">
        <TableRow className="hover:bg-transparent">
          <TableHead scope="col" className={cn(HEAD, "pl-5")}>When (UTC)</TableHead>
          <TableHead scope="col" className={HEAD}>Type</TableHead>
          <TableHead scope="col" className={cn(HEAD, "text-right")}>Change</TableHead>
          <TableHead scope="col" className={cn(HEAD, "text-right")}>On hand after</TableHead>
          <TableHead scope="col" className={cn(HEAD, "pr-5")}>Reason / note</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {movements.map((movement) => (
          <TableRow key={movement.id}>
            <TableCell className="py-2.5 pl-5 text-muted-foreground">
              <time dateTime={movement.createdAt}>{formatDateTime(movement.createdAt)}</time>
            </TableCell>
            <TableCell className="py-2.5">{REASON_LABELS[movement.reason]}</TableCell>
            <TableCell className="py-2.5 text-right">
              <span
                className={cn(
                  "inline-flex min-w-10 justify-center rounded-md px-1.5 py-0.5 font-mono text-xs font-medium tabular-nums",
                  movement.delta < 0 ? "bg-destructive/10 text-destructive" : "bg-success/12 text-success-foreground",
                )}
              >
                {movement.delta > 0 ? `+${movement.delta}` : movement.delta}
              </span>
            </TableCell>
            <TableCell className="py-2.5 text-right tabular-nums">{movement.onHandAfter}</TableCell>
            <TableCell className="max-w-72 truncate py-2.5 pr-5 text-muted-foreground">
              {isOrderMovement(movement.reason) && movement.reference && isId(movement.reference) ? (
                <Link
                  href={`/admin/orders/${movement.reference}`}
                  className="rounded-sm font-mono text-xs text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  Order {movement.reference.slice(0, 8)}
                </Link>
              ) : (
                movement.note
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
