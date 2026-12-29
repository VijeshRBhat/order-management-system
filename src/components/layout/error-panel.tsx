"use client";

import { motion, useReducedMotion } from "motion/react";
import { RotateCw, TriangleAlert } from "lucide-react";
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
  const reduceMotion = useReducedMotion();

  return (
    <section role="alert" className="relative isolate mx-auto w-full max-w-lg px-4 py-20 text-center sm:py-28">
      <div aria-hidden="true" className="bg-aurora absolute inset-0 -z-10 opacity-70 blur-2xl" />
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-5"
      >
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl border bg-card shadow-lift">
          <TriangleAlert className="size-7 text-warning" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{title}</h1>
        <p className="text-muted-foreground text-pretty">
          Something went wrong while loading this page. Please try again.
        </p>
        {digest ? (
          <p className="text-xs text-muted-foreground">
            Reference: <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono">{digest}</code>
          </p>
        ) : null}
        <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
          <button type="button" onClick={onRetry} className={buttonClass("primary")}>
            <RotateCw aria-hidden="true" />
            Try again
          </button>
          <Link href={homeHref} className={buttonClass("secondary")}>
            {homeLabel}
          </Link>
        </div>
      </motion.div>
    </section>
  );
}
