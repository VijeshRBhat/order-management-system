import { z } from "zod";
import { safeRedirectPath } from "@/lib/auth/safe-redirect";

export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 72; // bcrypt limit used by Supabase Auth

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address." }));

const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, { error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` })
  .max(PASSWORD_MAX_LENGTH, { error: `Password must be at most ${PASSWORD_MAX_LENGTH} characters.` });

const next = z.string().optional().transform((value) => safeRedirectPath(value));

export const signInSchema = z.object({
  email,
  password: z.string().min(1, { error: "Enter your password." }),
  next,
});

export const signUpSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, { error: "Enter your name." })
    .max(100, { error: "Name must be at most 100 characters." }),
  email,
  password: newPassword,
  next,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((data) => data.password === data.confirmPassword, {
    error: "Passwords do not match.",
    path: ["confirmPassword"],
  });
