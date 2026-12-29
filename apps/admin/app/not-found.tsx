import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/forms/form-controls";

export const metadata: Metadata = { title: "Not found" };

export default function AdminNotFound() {
  return (
    <main id="main-content" className="mx-auto w-full max-w-lg px-4 py-24 text-center">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-3 text-muted-foreground">That admin page does not exist, or the record was removed.</p>
      <div className="mt-6">
        <Link href="/" className={buttonClass("primary")}>
          <ArrowLeft aria-hidden="true" />
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
