import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/forms/form-controls";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <section className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-zinc-700">
        The page you&apos;re looking for doesn&apos;t exist or is no longer
        available.
      </p>
      <Link href="/" className={buttonClass("primary")}>
        Back to products
      </Link>
    </section>
  );
}
