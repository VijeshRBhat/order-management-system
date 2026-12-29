import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AppRole, Database } from "../../src/lib/database.types";
import type { AdminEnv } from "./seed-env";

/**
 * `Database` mirrors what the `authenticated` role may write, so it forbids
 * updating profiles.role. The service role is not bound by those column
 * grants; this type widens only that one column for the CLI.
 */
type PublicSchema = Database["public"];
type ProfilesTable = PublicSchema["Tables"]["profiles"];
type ServiceRoleDatabase = {
  public: Omit<PublicSchema, "Tables"> & {
    Tables: Omit<PublicSchema["Tables"], "profiles"> & {
      profiles: Omit<ProfilesTable, "Update"> & { Update: ProfilesTable["Update"] & { role?: AppRole } };
    };
  };
};

export interface UserSpec {
  email: string;
  password: string;
  displayName: string;
}

export interface ProvisionedUser {
  id: string;
  email: string;
  created: boolean;
}

/**
 * Creates and promotes users with the service-role key. CLI-only: this file
 * is never imported by the Next.js app.
 */
export class UserProvisioner {
  private constructor(private readonly client: SupabaseClient<ServiceRoleDatabase>) {}

  static fromEnv(env: AdminEnv): UserProvisioner {
    return new UserProvisioner(
      createClient<ServiceRoleDatabase>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      }),
    );
  }

  /** Create a confirmed user, or return the existing one unchanged (password is not reset). */
  async ensureUser(spec: UserSpec): Promise<ProvisionedUser> {
    const email = spec.email.trim().toLowerCase();
    const { data, error } = await this.client.auth.admin.createUser({
      email,
      password: spec.password,
      email_confirm: true,
      user_metadata: { display_name: spec.displayName },
    });

    if (!error) return { id: data.user.id, email, created: true };
    if (error.code !== "email_exists" && error.code !== "user_already_exists") {
      throw new Error(`Could not create user ${email}: ${error.message}`);
    }

    const existing = await this.findProfileId(email);
    if (!existing) throw new Error(`User ${email} exists in Auth but has no profile row.`);
    return { id: existing, email, created: false };
  }

  /** Returns the profile id, or null when no user has that email. */
  async findProfileId(email: string): Promise<string | null> {
    const { data, error } = await this.client
      .from("profiles")
      .select("id")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();
    if (error) throw new Error(`Profile lookup failed: ${error.message}`);
    return data?.id ?? null;
  }

  async setRole(userId: string, role: AppRole): Promise<void> {
    const { error } = await this.client.from("profiles").update({ role }).eq("id", userId);
    if (error) throw new Error(`Could not set role: ${error.message}`);
  }
}
