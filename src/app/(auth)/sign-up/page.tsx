import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { GoogleButton } from "@/components/auth/google-button";
import { signInWithGoogleAction } from "../oauth/actions";
import { AuthLink } from "@/components/auth/auth-link";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { getSessionUser } from "@/lib/auth/session";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";
import { PASSWORD_MIN_LENGTH } from "../schemas";
import { signUpAction } from "./actions";

export const metadata: Metadata = { title: "Create an account" };

interface SignUpPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const next = safeRedirectPath(typeof params.next === "string" ? params.next : undefined);
  if (await getSessionUser()) redirect(next);

  const signInHref = next === "/" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(next)}`;

  return (
    <AuthCard
      title="Create an account"
      description="An account is required to place and track orders."
      footer={
        <p>
          Already have an account? <AuthLink href={signInHref}>Sign in</AuthLink>
        </p>
      }
    >
      <GoogleButton action={signInWithGoogleAction} next={next} />
      <SignUpForm action={signUpAction} next={next} passwordMinLength={PASSWORD_MIN_LENGTH} />
    </AuthCard>
  );
}
