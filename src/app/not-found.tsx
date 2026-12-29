import { ArrowLeft, PackageSearch } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/forms/form-controls";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <section className="relative isolate mx-auto w-full max-w-xl px-4 py-20 text-center sm:py-28">
      <div aria-hidden="true" className="bg-aurora absolute inset-0 -z-10 opacity-70 blur-2xl" />
      <div aria-hidden="true" className="relative mx-auto mb-8 w-fit animate-fade-up">
        <p className="text-gradient text-[7rem] leading-none font-semibold tracking-tighter sm:text-[9rem]">404</p>
        <div className="absolute -right-6 -bottom-2 flex size-16 rotate-6 items-center justify-center rounded-2xl border bg-card shadow-lift">
          <PackageSearch className="size-8 text-brand" />
        </div>
      </div>
      <div className="animate-fade-up space-y-4 [animation-delay:120ms]">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Page not found</h1>
        <p className="text-muted-foreground text-pretty">
          The page you&apos;re looking for doesn&apos;t exist or is no longer available. It may have been
          moved, or the parcel was never sent.
        </p>
        <div className="pt-2">
          <Link href="/" className={buttonClass("primary")}>
            <ArrowLeft aria-hidden="true" />
            Back to products
          </Link>
        </div>
      </div>
    </section>
  );
}
