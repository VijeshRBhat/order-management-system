import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { loadProduct } from "./load-product";

/**
 * Resolves the product before this segment's loading.tsx boundary starts
 * streaming, so an unknown or inactive product gets a real HTTP 404 (a
 * notFound() thrown inside the streamed page would arrive with status 200).
 * The lookup is memoised, so the page reuses it.
 */
export default async function ProductLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) {
  if (!(await loadProduct((await params).id))) notFound();
  return children;
}
