"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/action-result";

export type FormAction<T> = (prev: ActionResult<T> | null, formData: FormData) => Promise<ActionResult<T>>;

interface ActionFormOptions<T> {
  resetOnSuccess?: boolean;
  /** Toast shown after each successful submit, in addition to the inline message. */
  successToast?: (data: T) => string;
}

/**
 * useActionState wired through onSubmit instead of the form `action` prop, so
 * React does not reset the form's fields when the server rejects the input.
 * With `resetOnSuccess`, fields are cleared only after a successful submit.
 */
export function useActionForm<T>(action: FormAction<T>, options: ActionFormOptions<T> = {}) {
  const { resetOnSuccess = false, successToast } = options;
  const [result, dispatch, pending] = useActionState(async (prev: ActionResult<T> | null, formData: FormData) => {
    const next = await action(prev, formData);
    if (next.ok && successToast) toast.success(successToast(next.data));
    return next;
  }, null);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (resetOnSuccess && result?.ok) formRef.current?.reset();
  }, [result, resetOnSuccess]);

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    formRef.current = event.currentTarget;
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { result, pending, onSubmit };
}
