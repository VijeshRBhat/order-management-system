import { CheckCircle2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isId } from "@/domain/ids";
import { formatMoney } from "@/domain/money";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminProductRepository } from "@/repositories/admin-product-repository";
import { CatalogRepository } from "@/repositories/catalog-repository";
import { ActiveBadge } from "@/components/admin/active-badge";
import { AdminCard } from "@/components/admin/admin-card";
import { PageHeader } from "@/components/admin/page-header";
import { ProductActiveToggle } from "@/components/admin/product-active-toggle";
import { ProductForm } from "@/components/admin/product-form";
import { ProductImageForm } from "@/components/admin/product-image-form";
import { StockAdjustForm } from "@/components/admin/stock-adjust-form";
import { StockLevel } from "@/components/admin/stock-level";
import { StockMovementsTable } from "@/components/admin/stock-movements-table";
import { ToastOnMount } from "@/components/admin/toast-on-mount";
import {
  adjustStockAction,
  setProductActiveAction,
  updateProductAction,
  uploadProductImageAction,
} from "../actions";

export const metadata: Metadata = { title: "Edit product" };

const RECENT_MOVEMENTS = 20;

/** Exact minor-to-major conversion for the price input (avoids float formatting). */
function toMajorUnits(minor: number): string {
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; image?: string }>;
}) {
  const [{ id }, { created, image }] = await Promise.all([params, searchParams]);
  const { supabase } = await requireAdminPage(`/products/${id}`);
  if (!isId(id)) notFound();

  const repository = new AdminProductRepository(supabase);
  const [product, movements, categories] = await Promise.all([
    repository.findById(id),
    repository.recentStockMovements(id, RECENT_MOVEMENTS),
    new CatalogRepository(supabase).listCategories(),
  ]);
  if (!product) notFound();

  return (
    <>
      <PageHeader
        back={{ href: "/products", label: "All products" }}
        title={product.name}
        meta={<ActiveBadge active={product.active} />}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono">{product.sku}</span>
            <span aria-hidden="true">·</span>
            <span>{formatMoney(product.priceMinor, product.currency)}</span>
            <span aria-hidden="true">·</span>
            <StockLevel onHand={product.onHand} />
            <span className="sr-only">on hand</span>
          </span>
        }
      />
      {created === "1" ? (
        <>
          <p
            role="status"
            className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success-foreground"
          >
            <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
            {image === "failed" ? "Product created, but the image could not be uploaded. Please try again below." : "Product created."}
          </p>
          <ToastOnMount message="Product created." />
        </>
      ) : null}

      <div
        className="grid animate-fade-up grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
        style={{ animationDelay: "80ms" }}
      >
        <div className="space-y-6">
          <ProductForm
            product={{
              id: product.id,
              sku: product.sku,
              name: product.name,
              description: product.description,
              price: toMajorUnits(product.priceMinor),
              categoryId: product.categoryId,
            }}
            categories={categories}
            action={updateProductAction.bind(null, product.id)}
          />
          <AdminCard
            title="Stock"
            description={
              <>
                Currently <span className="font-semibold text-foreground tabular-nums">{product.onHand}</span> on
                hand (stock reserved by unpaid orders is already deducted).
              </>
            }
          >
            <div className="p-5">
              <StockAdjustForm action={adjustStockAction.bind(null, product.id)} />
            </div>
            <h3 className="border-t bg-muted/20 px-5 pt-4 pb-2 text-sm font-semibold">Recent movements</h3>
            <StockMovementsTable movements={movements} />
          </AdminCard>
        </div>
        <div className="space-y-6">
          <AdminCard title="Image" description="Shown on the storefront and in the cart.">
            <div className="p-5">
              <ProductImageForm
                productName={product.name}
                imageUrl={product.imageUrl}
                action={uploadProductImageAction.bind(null, product.id)}
              />
            </div>
          </AdminCard>
          <AdminCard title="Visibility" description="Hidden products cannot be ordered.">
            <div className="p-5">
              <ProductActiveToggle
                active={product.active}
                toggle={setProductActiveAction.bind(null, product.id, !product.active)}
              />
            </div>
          </AdminCard>
        </div>
      </div>
    </>
  );
}
