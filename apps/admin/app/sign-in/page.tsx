import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { LogoMark } from "@/components/layout/logo";
import { ADMIN_FORBIDDEN_PATH, getSessionUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { publicEnv } from "@/lib/public-env";
import { adminSignInAction } from "@admin/lib/auth-actions";
import { NOT_ADMIN_MESSAGE } from "@admin/lib/auth-messages";
import { AdminSignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

/** Only known codes are rendered; the query string itself is never echoed. */
const ERROR_MESSAGES: Partial<Record<string, string>> = {
  forbidden: NOT_ADMIN_MESSAGE,
};

interface SignInPageProps {
  searchParams: Promise<{
    next?: string | string[];
    error?: string | string[];
  }>;
}

/**
 * Admin console sign-in (email + password only). There is no sign-up or
 * password reset here: admins are provisioned out of band, and password
 * recovery happens on the storefront.
 */
export default async function AdminSignInPage({
  searchParams,
}: SignInPageProps) {
  const params = await searchParams;
  const next = safeRedirectPath(
    typeof params.next === "string" ? params.next : undefined,
  );

  const user = await getSessionUser();
  if (user) redirect(user.role === "admin" ? next : ADMIN_FORBIDDEN_PATH);

  const notice =
    typeof params.error === "string" ? ERROR_MESSAGES[params.error] : undefined;

  return (
    <main
      id="main-content"
      className="relative isolate flex min-h-dvh items-center justify-center px-4 py-16"
    >
      <div
        aria-hidden="true"
        className="bg-aurora absolute inset-0 -z-10 opacity-50"
      />
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-sm space-y-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoMark className="size-10" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              <span className="font-brand font-normal tracking-wide">
                FastCart
              </span>{" "}
              Admin
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Sign in with your admin account.
            </p>
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-6 shadow-soft">
          <AdminSignInForm
            action={adminSignInAction}
            next={next}
            notice={notice}
          />
        </div>
        <p className="text-center text-sm text-muted-foreground">
          <a
            href={`${publicEnv.storefrontUrl}/forgot-password`}
            className="font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Forgot your password?
          </a>
        </p>
      </div>
    </main>
  );
}
