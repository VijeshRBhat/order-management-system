import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <section
      aria-labelledby="auth-card-title"
      className="mx-auto w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <h1 id="auth-card-title" className="text-2xl font-semibold text-zinc-900">
        {title}
      </h1>
      {description ? <p className="mt-2 text-sm text-zinc-600">{description}</p> : null}
      <div className="mt-6">{children}</div>
      {footer ? <div className="mt-6 space-y-2 text-sm text-zinc-600">{footer}</div> : null}
    </section>
  );
}
