import type { ReactNode } from "react";

interface AuthCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <section aria-labelledby="auth-card-title" className="w-full max-w-sm animate-fade-up">
      <h1 id="auth-card-title" className="text-3xl font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      {description ? <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
      <div className="mt-8">{children}</div>
      {footer ? <div className="mt-8 space-y-2 border-t pt-6 text-sm text-muted-foreground">{footer}</div> : null}
    </section>
  );
}
