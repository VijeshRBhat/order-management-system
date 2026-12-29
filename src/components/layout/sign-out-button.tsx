interface SignOutButtonProps {
  action: () => Promise<void>;
}

/** Sign-out is a POST form submission (server action), never a GET link. */
export function SignOutButton({ action }: SignOutButtonProps) {
  return (
    <form action={action}>
      <button
        type="submit"
        className="rounded-md px-2 py-1 text-sm font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:ring-2 focus-visible:ring-zinc-900 focus-visible:outline-none"
      >
        Sign out
      </button>
    </form>
  );
}
