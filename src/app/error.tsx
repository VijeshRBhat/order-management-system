"use client";

import { ErrorPanel } from "@/components/layout/error-panel";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorPanel
      title="We couldn't load this page"
      homeHref="/"
      homeLabel="Back to products"
      digest={error.digest}
      onRetry={reset}
    />
  );
}
