"use client";

import { ErrorPanel } from "@/components/layout/error-panel";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorPanel
      title="This admin page failed to load"
      homeHref="/"
      homeLabel="Back to dashboard"
      digest={error.digest}
      onRetry={reset}
    />
  );
}
