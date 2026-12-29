import { Button } from "@/components/ui/button";

interface GoogleButtonProps {
  action: (formData: FormData) => Promise<void>;
  next: string;
}

/** "Continue with Google" plus an "or" divider above the email form. */
export function GoogleButton({ action, next }: GoogleButtonProps) {
  return (
    <div className="mb-5 space-y-5">
      <form action={action}>
        <input type="hidden" name="next" value={next} />
        <Button type="submit" variant="outline" className="w-full gap-2">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.7 2.3 2.4 6.6 2.4 12s4.3 9.7 9.6 9.7c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12Z" />
          </svg>
          Continue with Google
        </Button>
      </form>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
