import type { OrderStatus } from "@/lib/database.types";
import { ORDER_STATUS_LABELS } from "@/domain/order-status";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STYLES: Record<OrderStatus, { badge: string; dot: string }> = {
  pending_payment: {
    badge: "bg-warning/15 text-warning-foreground border-warning/30",
    dot: "bg-warning",
  },
  paid: { badge: "bg-success/12 text-success-foreground border-success/30", dot: "bg-success" },
  fulfilled: { badge: "bg-info/12 text-info-foreground border-info/30", dot: "bg-info" },
  cancelled: { badge: "bg-muted text-muted-foreground border-border", dot: "bg-muted-foreground/60" },
  refunded: { badge: "bg-brand/10 text-brand border-brand/25", dot: "bg-brand" },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const style = STYLES[status];
  return (
    <Badge variant="outline" className={cn("h-6 gap-1.5 px-2.5", style.badge)}>
      <span aria-hidden="true" className={cn("size-1.5 rounded-full", style.dot)} />
      {ORDER_STATUS_LABELS[status]}
    </Badge>
  );
}
