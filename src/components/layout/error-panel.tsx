"use client";

import Link from "next/link";
import { buttonClass } from "@/components/forms/form-controls";

/**
 * Shared UI for route error boundaries. Shows a safe, generic message (server
 * errors are logged server-side; the digest lets support correlate them).
 */
export function ErrorPanel({
  title,
  homeHref,
  homeLabel,
  digest,
  onRetry,
}: {
  title: string;
  homeHref: string;
  homeLabel: string;
  digest?: string;
  onRetry: () => void;
}) {
  return (
    <section
      role="alert"
      className="mx-auto max-w-lg space-y-4 py-16 text-center"
    >
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-zinc-700">
        Something went wrong while loading this page. Please try again.
      </p>
      {digest ? (
        <p className="text-xs text-zinc-500">Reference: {digest}</p>
      ) : null}
      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={onRetry}
          className={buttonClass("primary")}
        >
          Try again
        </button>
        <Link href={homeHref} className={buttonClass("secondary")}>
          {homeLabel}
        </Link>
      </div>
    </section>
  );
}
