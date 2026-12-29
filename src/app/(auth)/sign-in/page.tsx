import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthLink } from "@/components/auth/auth-link";
import { FormStatus } from "@/components/auth/form-status";
import { SignInForm } from "@/components/auth/sign-in-form";
import { getSessionUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { signInAction } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

/** Only known codes are rendered; the query string itself is never echoed. */
const ERROR_MESSAGES: Partial<Record<string, string>> = {
  link_invalid:
    "That link has expired or was already used. If you already confirmed your email, just sign in below.",
};

const NOTICE_MESSAGES: Partial<Record<string, string>> = {
  email_confirmed: "Your email is confirmed. Sign in to continue.",
};

interface SignInPageProps {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[]; notice?: string | string[] }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const next = safeRedirectPath(typeof params.next === "string" ? params.next : undefined);
  if (await getSessionUser()) redirect(next);

  const linkError = typeof params.error === "string" ? ERROR_MESSAGES[params.error] : undefined;
  const notice = typeof params.notice === "string" ? NOTICE_MESSAGES[params.notice] : undefined;
  const signUpHref = next === "/" ? "/sign-up" : `/sign-up?next=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title="Sign in"
      description="Sign in to check out and view your orders."
      footer={
        <>
          <p>
            <AuthLink href="/forgot-password">Forgot your password?</AuthLink>
          </p>
          <p>
            New here? <AuthLink href={signUpHref}>Create an account</AuthLink>
          </p>
        </>
      }
    >
      {linkError ? (
        <div className="mb-4">
          <FormStatus state={{ status: "error", error: linkError }} />
        </div>
      ) : notice ? (
        <div className="mb-4">
          <FormStatus state={{ status: "success", message: notice }} />
        </div>
      ) : null}
      <SignInForm action={signInAction} next={next} />
    </AuthCard>
  );
}
