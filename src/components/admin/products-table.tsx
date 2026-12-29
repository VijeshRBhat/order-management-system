import { PackagePlus, Pencil } from "lucide-react";
import Link from "next/link";
import { formatMoney } from "@/domain/money";
import type { AdminProduct } from "@/repositories/admin-product-repository";
import { ActiveBadge } from "@/components/admin/active-badge";
import { EmptyState } from "@/components/admin/empty-state";
import { ProductThumb } from "@/components/admin/product-thumb";
import { StockLevel } from "@/components/admin/stock-level";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const HEAD = "text-xs font-medium tracking-wide text-muted-foreground uppercase";

/**
 * All products, including inactive ones, with current stock on hand. The name link
 * stretches over its row (::after) so the whole row opens the product.
 */
export function ProductsTable({
  products,
  categoryNames = new Map(),
}: {
  products: AdminProduct[];
  /** category id -> display name */
  categoryNames?: ReadonlyMap<string, string>;
}) {
  if (products.length === 0) {
    return (
      <EmptyState
        icon={PackagePlus}
        title="No products yet"
        description="Create your first product to start selling."
        action={
          <Button asChild>
            <Link href="/products/new">New product</Link>
          </Button>
        }
      />
    );
  }

  return (
    <Table>
      <caption className="sr-only">Products</caption>
      <TableHeader className="bg-muted/40">
        <TableRow className="hover:bg-transparent">
          <TableHead scope="col" className={cn(HEAD, "pl-5")}>Product</TableHead>
          <TableHead scope="col" className={HEAD}>SKU</TableHead>
          <TableHead scope="col" className={HEAD}>Category</TableHead>
          <TableHead scope="col" className={cn(HEAD, "text-right")}>Price</TableHead>
          <TableHead scope="col" className={HEAD}>On hand</TableHead>
          <TableHead scope="col" className={HEAD}>Status</TableHead>
          <TableHead scope="col" className={cn(HEAD, "pr-5 text-right")}>
            <span className="sr-only">Edit</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => (
          <TableRow key={product.id} className="group relative">
            <th scope="row" className="py-3 pr-2 pl-5 text-left font-medium">
              <span className="flex items-center gap-3">
                <ProductThumb src={product.imageUrl} />
                <Link
                  href={`/products/${product.id}`}
                  className="max-w-64 truncate rounded-sm outline-none after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                >
                  {product.name}
                </Link>
              </span>
            </th>
            <TableCell className="py-3 font-mono text-xs text-muted-foreground">{product.sku}</TableCell>
            <TableCell className="py-3 text-sm text-muted-foreground">
              {(product.categoryId && categoryNames.get(product.categoryId)) ?? "Uncategorised"}
            </TableCell>
            <TableCell className="py-3 text-right font-medium tabular-nums">
              {formatMoney(product.priceMinor, product.currency)}
            </TableCell>
            <TableCell className="py-3">
              <StockLevel onHand={product.onHand} />
            </TableCell>
            <TableCell className="py-3">
              <ActiveBadge active={product.active} />
            </TableCell>
            <TableCell className="py-3 pr-5 text-right">
              <span
                aria-hidden="true"
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors group-hover:bg-muted group-hover:text-foreground"
              >
                <Pencil className="size-3.5" />
                Edit
              </span>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
