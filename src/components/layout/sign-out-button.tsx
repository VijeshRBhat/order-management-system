"use client";

import { LogOut } from "lucide-react";
import { buttonClass } from "@/components/forms/form-controls";
import { useCart } from "@/components/cart/cart-provider";
import { cn } from "@/lib/utils";

interface SignOutButtonProps {
  action: () => Promise<void>;
  className?: string;
}

/** Sign-out is a POST form submission (server action), never a GET link. Also empties the localStorage cart. */
export function SignOutButton({ action, className }: SignOutButtonProps) {
  const { clear } = useCart();
  return (
    <form action={action} onSubmit={clear}>
      <button type="submit" className={cn(buttonClass("secondary"), "w-full", className)}>
        <LogOut aria-hidden="true" />
        Sign out
      </button>
    </form>
  );
}
