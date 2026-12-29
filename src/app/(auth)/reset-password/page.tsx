import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthLink } from "@/components/auth/auth-link";
import { FormStatus } from "@/components/auth/form-status";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { isRecentRecoverySession } from "@/lib/auth/recovery-session";
import { getSessionUser } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PASSWORD_MIN_LENGTH } from "../schemas";
import { resetPasswordAction } from "./actions";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  const fromResetLink = user ? await isRecentRecoverySession(await createSupabaseServerClient()) : false;

  if (!user || !fromResetLink) {
    return (
      <AuthCard
        title="Reset link required"
        footer={
          <p>
            <AuthLink href="/forgot-password">Request a new reset link</AuthLink>
          </p>
        }
      >
        <FormStatus
          state={{
            status: "error",
            error: "Open the link from your password reset email to choose a new password. Links expire after a short time.",
          }}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password" description={`Signed in as ${user.email}.`}>
      <ResetPasswordForm action={resetPasswordAction} passwordMinLength={PASSWORD_MIN_LENGTH} />
    </AuthCard>
  );
}
