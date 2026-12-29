/**
 * Create the demo admin and customer accounts (idempotent).
 *   npx tsx --env-file=.env.local scripts/seed-users.ts
 */
import { readSeedUsersEnv } from "./lib/seed-env";
import { UserProvisioner, type ProvisionedUser } from "./lib/user-provisioner";

function report(label: string, user: ProvisionedUser): void {
  console.log(`  ${label.padEnd(9)} ${user.email} (${user.created ? "created" : "already existed"})`);
}

async function main(): Promise<void> {
  const env = readSeedUsersEnv();
  const provisioner = UserProvisioner.fromEnv(env);

  console.log("Seeding users...");
  const admin = await provisioner.ensureUser({
    email: env.SEED_ADMIN_EMAIL,
    password: env.SEED_ADMIN_PASSWORD,
    displayName: "Vijesh Bhat",
  });
  await provisioner.setRole(admin.id, "admin");
  report("admin", admin);

  const customer = await provisioner.ensureUser({
    email: env.SEED_CUSTOMER_EMAIL,
    password: env.SEED_CUSTOMER_PASSWORD,
    displayName: "Vijesh (Customer)",
  });
  report("customer", customer);

  console.log("Done. Existing accounts keep their current passwords.");
}

main().catch((error: unknown) => {
  console.error(`seed-users failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
