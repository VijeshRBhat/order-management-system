import { LogOut } from "lucide-react";
import { buttonClass } from "@/components/forms/form-controls";
import { cn } from "@/lib/utils";

interface SignOutButtonProps {
  action: () => Promise<void>;
  className?: string;
}

/** Sign-out is a POST form submission (server action), never a GET link. */
export function SignOutButton({ action, className }: SignOutButtonProps) {
  return (
    <form action={action}>
      <button type="submit" className={cn(buttonClass("secondary"), "w-full", className)}>
        <LogOut aria-hidden="true" />
        Sign out
      </button>
    </form>
  );
}
