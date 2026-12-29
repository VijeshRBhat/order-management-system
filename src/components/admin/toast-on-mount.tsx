"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/** Shows a success toast once when rendered (e.g. after a redirect). Renders nothing. */
export function ToastOnMount({ message }: { message: string }) {
  useEffect(() => {
    // A fixed id dedupes the toast if the effect runs twice (Strict Mode).
    toast.success(message, { id: message });
  }, [message]);
  return null;
}
