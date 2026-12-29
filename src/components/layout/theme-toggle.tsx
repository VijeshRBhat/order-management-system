"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

/**
 * Light/dark toggle switch. The thumb position comes from the `dark` class on
 * <html>, so the first paint is correct without a hydration mismatch;
 * aria-checked is filled in once the theme is known on the client.
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label="Dark mode"
      title="Toggle dark mode"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border bg-muted transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none dark:bg-primary/30"
    >
      <span className="pointer-events-none absolute left-0.5 inline-flex size-6 items-center justify-center rounded-full bg-background text-foreground shadow-sm transition-transform duration-200 dark:translate-x-5">
        <Sun className="size-3.5 dark:hidden" aria-hidden="true" />
        <Moon className="hidden size-3.5 dark:block" aria-hidden="true" />
      </span>
    </button>
  );
}
