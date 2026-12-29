import Link from "next/link";
import { formatMoney } from "@/domain/money";
import type { AdminProduct } from "@/repositories/admin-product-repository";

/** All products, including inactive ones, with current stock on hand. */
export function ProductsTable({ products }: { products: AdminProduct[] }) {
  if (products.length === 0) {
    return <p className="text-sm text-zinc-600">No products yet.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-zinc-200">
      <table className="min-w-full divide-y divide-zinc-200 text-sm">
        <caption className="sr-only">Products</caption>
        <thead className="bg-zinc-50 text-left text-zinc-700">
          <tr>
            <th scope="col" className="px-4 py-2 font-medium">Name</th>
            <th scope="col" className="px-4 py-2 font-medium">SKU</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">Price</th>
            <th scope="col" className="px-4 py-2 text-right font-medium">On hand</th>
            <th scope="col" className="px-4 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 bg-white">
          {products.map((product) => (
            <tr key={product.id}>
              <th scope="row" className="px-4 py-2 text-left font-medium">
                <Link
                  href={`/admin/products/${product.id}`}
                  className="text-zinc-900 underline-offset-2 hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
                >
                  {product.name}
                </Link>
              </th>
              <td className="px-4 py-2 font-mono text-xs text-zinc-700">{product.sku}</td>
              <td className="px-4 py-2 text-right tabular-nums">
                {formatMoney(product.priceMinor, product.currency)}
              </td>
              <td className={`px-4 py-2 text-right tabular-nums ${product.onHand === 0 ? "text-red-700" : ""}`}>
                {product.onHand}
              </td>
              <td className="px-4 py-2">
                {product.active ? (
                  <span className="text-emerald-800">Active</span>
                ) : (
                  <span className="text-zinc-600">Inactive</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
