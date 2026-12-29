/**
 * Grant the admin role to an existing user.
 *   npx tsx --env-file=.env.local scripts/promote-admin.ts someone@example.com
 */
import { z } from "zod";
import { readAdminEnv } from "./lib/seed-env";
import { UserProvisioner } from "./lib/user-provisioner";

async function main(): Promise<void> {
  const parsed = z.email().safeParse(process.argv[2]?.trim().toLowerCase());
  if (!parsed.success) {
    throw new Error("Usage: promote-admin <email>");
  }

  const provisioner = UserProvisioner.fromEnv(readAdminEnv());
  const userId = await provisioner.findProfileId(parsed.data);
  if (!userId) throw new Error(`No user found with email ${parsed.data}. Ask them to sign up first.`);

  await provisioner.setRole(userId, "admin");
  console.log(`${parsed.data} is now an admin.`);
}

main().catch((error: unknown) => {
  console.error(`promote-admin failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
