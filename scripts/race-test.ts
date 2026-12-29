/**
 * Live concurrency check for create_order against a real Supabase project.
 *
 * Creates temporary products and confirmed test customers, fires simultaneous
 * create_order calls (each through its own HTTP request / PostgREST connection),
 * verifies that stock is never oversold, then deletes everything it created.
 *
 *   npm run race-test
 *
 * Scenarios:
 *   1. Last unit:  1 in stock, N buyers  -> exactly 1 order.
 *   2. Few units:  3 in stock, N buyers  -> exactly 3 orders.
 *   3. Deadlock:   2 products, 5 each; half the buyers send [A,B], half [B,A]
 *                  -> exactly 5 orders, no deadlock errors.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const env = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  })
  .parse(process.env);

const BUYERS = 10;
const RUN = Date.now().toString(36).toUpperCase();
const noSession = { auth: { persistSession: false, autoRefreshToken: false } };
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, noSession);

const createdUsers: string[] = [];
const createdProducts: string[] = [];

async function createProduct(label: string, onHand: number): Promise<string> {
  const id = randomUUID();
  const { error } = await admin.from("products").insert({
    id,
    sku: `RACE-${RUN}-${label}`,
    name: `Race test ${label} (temporary)`,
    description: "Temporary product for an automated concurrency test.",
    price_minor: 100,
    currency: "gbp",
    active: true,
  });
  if (error) throw new Error(`product insert: ${error.message}`);
  createdProducts.push(id);
  const { error: invError } = await admin.from("inventory").upsert({ product_id: id, on_hand: onHand });
  if (invError) throw new Error(`inventory upsert: ${invError.message}`);
  return id;
}

async function createBuyer(index: number): Promise<SupabaseClient> {
  const email = `vijeshrbhat+race-${RUN.toLowerCase()}-${index}@gmail.com`;
  const password = randomBytes(18).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`createUser: ${error?.message}`);
  createdUsers.push(data.user.id);
  const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, noSession);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw new Error(`signIn: ${signInError.message}`);
  return client;
}

type Outcome = { ok: boolean; message: string; ms: number };

/** Fire every call at once; each client is its own HTTP request. */
async function race(calls: Array<{ client: SupabaseClient; items: unknown[] }>): Promise<Outcome[]> {
  return Promise.all(
    calls.map(async ({ client, items }) => {
      const start = performance.now();
      const { data, error } = await client.rpc("create_order", { p_items: items });
      const ms = Math.round(performance.now() - start);
      return error ? { ok: false, message: error.message, ms } : { ok: true, message: String(data?.[0]?.order_id), ms };
    }),
  );
}

async function onHand(productId: string): Promise<number> {
  const { data, error } = await admin.from("inventory").select("on_hand").eq("product_id", productId).single();
  if (error) throw new Error(error.message);
  return data.on_hand;
}

async function movementCount(productId: string): Promise<number> {
  const { count, error } = await admin
    .from("stock_movements")
    .select("id", { count: "exact", head: true })
    .eq("product_id", productId)
    .lt("delta", 0);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

let failures = 0;
function check(label: string, actual: unknown, expected: unknown): void {
  const pass = actual === expected;
  if (!pass) failures++;
  console.log(`  ${pass ? "PASS" : "FAIL"}  ${label}: ${String(actual)} (expected ${String(expected)})`);
}

function summarise(outcomes: Outcome[]): void {
  const errors = new Map<string, number>();
  for (const o of outcomes.filter((o) => !o.ok)) errors.set(o.message, (errors.get(o.message) ?? 0) + 1);
  const times = outcomes.map((o) => o.ms);
  console.log(`  succeeded: ${outcomes.filter((o) => o.ok).length}, rejected: ${[...errors].map(([m, n]) => `${n}× ${m}`).join(", ") || "none"}`);
  console.log(`  latency ms: min ${Math.min(...times)}, max ${Math.max(...times)}`);
}

async function cleanup(): Promise<void> {
  console.log("\nCleaning up…");
  if (createdUsers.length) {
    const { error } = await admin.from("orders").delete().in("user_id", createdUsers);
    if (error) console.error(`  orders delete failed: ${error.message}`);
  }
  for (const id of createdProducts) {
    for (const [table, column] of [
      ["order_items", "product_id"],
      ["stock_movements", "product_id"],
      ["inventory", "product_id"],
      ["products", "id"],
    ] as const) {
      const { error } = await admin.from(table).delete().eq(column, id);
      if (error) console.error(`  ${table} delete failed for ${id}: ${error.message}`);
    }
  }
  for (const id of createdUsers) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) console.error(`  user delete failed for ${id}: ${error.message}`);
  }
  const { count: leftoverProducts } = await admin
    .from("products")
    .select("id", { count: "exact", head: true })
    .like("sku", `RACE-${RUN}-%`);
  console.log(`  removed ${createdUsers.length} users and ${createdProducts.length} products; leftover race products: ${leftoverProducts}`);
}

async function main(): Promise<void> {
  console.log(`Run ${RUN}: creating ${BUYERS} buyers…`);
  const buyers = await Promise.all(Array.from({ length: BUYERS }, (_, i) => createBuyer(i)));

  console.log("\n1. Last unit: 1 in stock, 10 simultaneous buyers");
  const last = await createProduct("LAST", 1);
  const r1 = await race(buyers.map((client) => ({ client, items: [{ product_id: last, quantity: 1 }] })));
  summarise(r1);
  check("orders created", r1.filter((o) => o.ok).length, 1);
  check("stock left", await onHand(last), 0);
  check("stock movements logged", await movementCount(last), 1);
  check("all rejections are insufficient_stock", r1.filter((o) => !o.ok).every((o) => o.message === "insufficient_stock"), true);

  console.log("\n2. Few units: 3 in stock, 10 simultaneous buyers");
  const few = await createProduct("FEW", 3);
  const r2 = await race(buyers.map((client) => ({ client, items: [{ product_id: few, quantity: 1 }] })));
  summarise(r2);
  check("orders created", r2.filter((o) => o.ok).length, 3);
  check("stock left", await onHand(few), 0);
  check("stock movements logged", await movementCount(few), 3);

  console.log("\n3. Opposite lock order: products A and B (5 each), half send [A,B], half [B,A]");
  const a = await createProduct("A", 5);
  const b = await createProduct("B", 5);
  const r3 = await race(
    buyers.map((client, i) => ({
      client,
      items: i % 2 === 0
        ? [{ product_id: a, quantity: 1 }, { product_id: b, quantity: 1 }]
        : [{ product_id: b, quantity: 1 }, { product_id: a, quantity: 1 }],
    })),
  );
  summarise(r3);
  check("orders created", r3.filter((o) => o.ok).length, 5);
  check("stock left A", await onHand(a), 0);
  check("stock left B", await onHand(b), 0);
  check("no deadlocks", r3.some((o) => /deadlock/i.test(o.message)), false);

  console.log(`\n${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`}`);
}

main()
  .catch((error: unknown) => {
    failures++;
    console.error("Race test aborted:", error instanceof Error ? error.message : error);
  })
  .finally(async () => {
    await cleanup();
    process.exitCode = failures === 0 ? 0 : 1;
  });
