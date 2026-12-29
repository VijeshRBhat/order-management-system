import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isId } from "@/domain/ids";
import { formatMoney } from "@/domain/money";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminProductRepository } from "@/repositories/admin-product-repository";
import { ProductActiveToggle } from "@/components/admin/product-active-toggle";
import { ProductForm } from "@/components/admin/product-form";
import { ProductImageForm } from "@/components/admin/product-image-form";
import { StockAdjustForm } from "@/components/admin/stock-adjust-form";
import { StockMovementsTable } from "@/components/admin/stock-movements-table";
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

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = `section-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section aria-labelledby={headingId} className="space-y-4 rounded-lg border border-zinc-200 bg-white p-6">
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string }>;
}) {
  const [{ id }, { created }] = await Promise.all([params, searchParams]);
  const { supabase } = await requireAdminPage(`/admin/products/${id}`);
  if (!isId(id)) notFound();

  const repository = new AdminProductRepository(supabase);
  const [product, movements] = await Promise.all([
    repository.findById(id),
    repository.recentStockMovements(id, RECENT_MOVEMENTS),
  ]);
  if (!product) notFound();

  return (
    <div className="space-y-6">
      <Link
        href="/admin/products"
        className="text-sm text-zinc-700 underline underline-offset-2 focus-visible:rounded focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
      >
        ← All products
      </Link>
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{product.name}</h1>
        <p className="text-sm text-zinc-700">
          <span className="font-mono">{product.sku}</span> · {formatMoney(product.priceMinor, product.currency)} ·{" "}
          {product.onHand} on hand · {product.active ? "Active" : "Inactive"}
        </p>
      </div>
      {created === "1" ? (
        <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          Product created.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          <Section title="Details">
            <ProductForm
              product={{
                id: product.id,
                sku: product.sku,
                name: product.name,
                description: product.description,
                price: toMajorUnits(product.priceMinor),
              }}
              action={updateProductAction.bind(null, product.id)}
            />
          </Section>
          <Section title="Stock">
            <p className="text-sm text-zinc-700">
              Currently <span className="font-semibold tabular-nums">{product.onHand}</span> on hand
              (stock reserved by unpaid orders is already deducted).
            </p>
            <StockAdjustForm action={adjustStockAction.bind(null, product.id)} />
            <h3 className="text-sm font-semibold text-zinc-800">Recent movements</h3>
            <StockMovementsTable movements={movements} />
          </Section>
        </div>
        <div className="space-y-6">
          <Section title="Visibility">
            <ProductActiveToggle
              active={product.active}
              toggle={setProductActiveAction.bind(null, product.id, !product.active)}
            />
          </Section>
          <Section title="Image">
            <ProductImageForm
              productName={product.name}
              imageUrl={product.imageUrl}
              action={uploadProductImageAction.bind(null, product.id)}
            />
          </Section>
        </div>
      </div>
    </div>
  );
}
