import { z } from "zod";

const adminEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

const seedUsersEnvSchema = adminEnvSchema.extend({
  SEED_ADMIN_EMAIL: z.email(),
  SEED_ADMIN_PASSWORD: z.string().min(8),
  SEED_CUSTOMER_EMAIL: z.email(),
  SEED_CUSTOMER_PASSWORD: z.string().min(8),
});

export type AdminEnv = z.infer<typeof adminEnvSchema>;
export type SeedUsersEnv = z.infer<typeof seedUsersEnvSchema>;

/** Validate env vars, reporting only the names of bad keys (never their values). */
function parse<T>(schema: z.ZodType<T>): T {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const keys = [...new Set(result.error.issues.map((issue) => issue.path.join(".")))].join(", ");
    throw new Error(`Invalid or missing environment variables: ${keys}. See .env.example.`);
  }
  return result.data;
}

export const readAdminEnv = (): AdminEnv => parse(adminEnvSchema);
export const readSeedUsersEnv = (): SeedUsersEnv => parse(seedUsersEnvSchema);
