"use client";

import { Clock, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Decorative hero icon for the checkout result page. */
export function ConfirmationIcon({ state }: { state: "paid" | "pending" | "cancelled" }) {
  const reduceMotion = useReducedMotion();

  if (state === "pending") {
    return (
      <span aria-hidden="true" className="relative flex size-20 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-warning/25 [animation-duration:2s]" />
        <span className="relative flex size-20 items-center justify-center rounded-full bg-warning/15 text-warning-foreground ring-1 ring-warning/30">
          <Clock className="size-9" />
        </span>
      </span>
    );
  }

  if (state === "cancelled") {
    return (
      <span
        aria-hidden="true"
        className="flex size-20 items-center justify-center rounded-full bg-muted text-muted-foreground ring-1 ring-border"
      >
        <X className="size-9" />
      </span>
    );
  }

  return (
    <motion.span
      aria-hidden="true"
      initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 18 }}
      className="relative flex size-20 items-center justify-center rounded-full bg-success text-background shadow-lift"
    >
      <motion.span
        className="absolute inset-0 rounded-full ring-8 ring-success/20"
        initial={reduceMotion ? false : { scale: 0.8, opacity: 0 }}
        animate={{ scale: 1.15, opacity: 1 }}
        transition={{ duration: 0.8, ease: EASE, delay: 0.15 }}
      />
      <svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="currentColor" strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round">
        <motion.path
          d="M5 12.5l4.5 4.5L19 7.5"
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.25 }}
        />
      </svg>
    </motion.span>
  );
}
