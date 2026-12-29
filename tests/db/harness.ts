import { PGlite, type Transaction } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

/**
 * In-process Postgres (PGlite) with a minimal Supabase shim, used to verify
 * the SQL migrations: RLS, column/function privileges and the SQL functions.
 */

const SUPABASE_DIR = resolve(process.cwd(), "supabase");
const MIGRATIONS_DIR = join(SUPABASE_DIR, "migrations");
export const SEED_FILE = join(SUPABASE_DIR, "seed.sql");

export type DbRole = "anon" | "authenticated" | "service_role";

/**
 * The parts of the Supabase platform the migrations depend on: API roles,
 * auth.users + auth.uid()/auth.role(), the storage tables, and Supabase's
 * default "grant everything in public to the API roles" privileges, so the
 * migrations' revokes are genuinely exercised.
 */
const SUPABASE_SHIM_SQL = `
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

create schema auth;
create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

create function auth.uid() returns uuid
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

create function auth.role() returns text
language sql stable
as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;

create schema storage;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text
);
alter table storage.objects enable row level security;

grant usage on schema public, auth, storage to anon, authenticated, service_role;
grant all on storage.objects to anon, authenticated, service_role;
grant select on storage.buckets to anon, authenticated, service_role;

alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

/** Error raised by the database, as surfaced by PGlite. */
export interface DbError {
  code: string;
  message: string;
  detail?: string;
}

function isDbError(value: unknown): value is DbError {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { code?: unknown }).code === "string" &&
    typeof (value as { message?: unknown }).message === "string"
  );
}

export type Executor = Pick<Transaction, "query" | "exec">;

export interface CreatedUser {
  id: string;
  email: string;
}

export interface CreatedProduct {
  id: string;
  sku: string;
  priceMinor: number;
}

export interface ProductOptions {
  priceMinor?: number;
  stock?: number;
  active?: boolean;
  currency?: string;
}

export interface OrderItemInput {
  product_id: string;
  quantity: number;
}

export interface CreatedOrder {
  order_id: string;
  total_minor: number;
  currency: string;
}

export class TestDatabase {
  private sequence = 0;

  private constructor(readonly pg: PGlite) {}

  /** Fresh database with the Supabase shim and every migration applied. */
  static async create(): Promise<TestDatabase> {
    const pg = await PGlite.create();
    await pg.exec(SUPABASE_SHIM_SQL);
    const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
    for (const file of files) {
      try {
        await pg.exec(await readFile(join(MIGRATIONS_DIR, file), "utf8"));
      } catch (error) {
        throw new Error(`Migration ${file} failed: ${String(error)}`, { cause: error });
      }
    }
    return new TestDatabase(pg);
  }

  async applySeed(): Promise<void> {
    await this.pg.exec(await readFile(SEED_FILE, "utf8"));
  }

  static seedExists(): boolean {
    return existsSync(SEED_FILE);
  }

  async close(): Promise<void> {
    await this.pg.close();
  }

  /**
   * Run `fn` in a transaction as an API role, the way PostgREST does:
   * SET LOCAL ROLE plus the JWT claims that auth.uid()/auth.role() read.
   * The transaction rolls back if `fn` throws.
   */
  asUser<T>(userId: string | null, role: DbRole, fn: (tx: Executor) => Promise<T>): Promise<T> {
    return this.pg.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId ?? ""]);
      await tx.query("select set_config('request.jwt.claim.role', $1, true)", [role]);
      await tx.exec(`set local role ${role}`);
      return fn(tx);
    });
  }

  asAnon<T>(fn: (tx: Executor) => Promise<T>): Promise<T> {
    return this.asUser(null, "anon", fn);
  }

  asCustomer<T>(userId: string, fn: (tx: Executor) => Promise<T>): Promise<T> {
    return this.asUser(userId, "authenticated", fn);
  }

  asService<T>(fn: (tx: Executor) => Promise<T>): Promise<T> {
    return this.asUser(null, "service_role", fn);
  }

  private nextSuffix(): string {
    this.sequence += 1;
    return `${Date.now().toString(36)}${this.sequence}`.toUpperCase();
  }

  /** Inserts an auth user; the on_auth_user_created trigger creates the profile. */
  async createUser(role: "customer" | "admin" = "customer"): Promise<CreatedUser> {
    const email = `user-${this.nextSuffix().toLowerCase()}@example.test`;
    const { rows } = await this.pg.query<{ id: string }>(
      "insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id",
      [email],
    );
    const id = rows[0].id;
    if (role === "admin") {
      await this.pg.query("update public.profiles set role = 'admin' where id = $1", [id]);
    }
    return { id, email };
  }

  /** Inserts a product + inventory row directly (as the owner, bypassing RLS). */
  async createProduct(options: ProductOptions = {}): Promise<CreatedProduct> {
    const sku = `SKU-${this.nextSuffix()}`;
    const priceMinor = options.priceMinor ?? 1000;
    const { rows } = await this.pg.query<{ id: string }>(
      `insert into public.products (sku, name, price_minor, active, currency)
       values ($1, $2, $3, $4, $5) returning id`,
      [sku, `Product ${sku}`, priceMinor, options.active ?? true, options.currency ?? "gbp"],
    );
    const id = rows[0].id;
    await this.pg.query("insert into public.inventory (product_id, on_hand) values ($1, $2)", [
      id,
      options.stock ?? 10,
    ]);
    return { id, sku, priceMinor };
  }

  async createOrder(userId: string, items: OrderItemInput[]): Promise<CreatedOrder> {
    return this.asCustomer(userId, async (tx) => {
      const { rows } = await tx.query<CreatedOrder>(
        "select order_id, total_minor, currency from public.create_order($1::jsonb)",
        [JSON.stringify(items)],
      );
      return rows[0];
    });
  }

  async onHand(productId: string): Promise<number> {
    const { rows } = await this.pg.query<{ on_hand: number }>(
      "select on_hand from public.inventory where product_id = $1",
      [productId],
    );
    return rows[0].on_hand;
  }

  async orderStatus(orderId: string): Promise<string> {
    const { rows } = await this.pg.query<{ status: string }>(
      "select status from public.orders where id = $1",
      [orderId],
    );
    return rows[0].status;
  }

  async count(sql: string, params: unknown[] = []): Promise<number> {
    const { rows } = await this.pg.query<{ n: number }>(`select count(*)::int as n from (${sql}) s`, params);
    return rows[0].n;
  }

  /** Runs a Stripe event through apply_stripe_event as service_role. */
  async applyStripeEvent(event: {
    id: string;
    type?: string;
    orderId: string | null;
    action: string;
    paymentIntentId?: string | null;
    amountMinor?: number | null;
    currency?: string | null;
  }): Promise<string> {
    return this.asService(async (tx) => {
      const { rows } = await tx.query<{ outcome: string }>(
        "select public.apply_stripe_event($1, $2, $3, $4, $5, $6, $7) as outcome",
        [
          event.id,
          event.type ?? "test.event",
          event.orderId,
          event.action,
          event.paymentIntentId ?? null,
          event.amountMinor ?? null,
          event.currency ?? null,
        ],
      );
      return rows[0].outcome;
    });
  }
}

/**
 * Asserts that `action` rejects with a database error. `message` is the
 * snake_case code from the SQL error contract (or any SQL error text, e.g.
 * "permission denied"); `code` defaults to P0001 when a contract code is given.
 * Returns the parsed JSON DETAIL when the error carries one.
 */
export async function expectDbError(
  action: Promise<unknown>,
  expected: { message: string | RegExp; code?: string },
): Promise<Record<string, unknown> | undefined> {
  let caught: unknown;
  try {
    await action;
  } catch (error) {
    caught = error;
  }
  assert.ok(caught !== undefined, `expected database error ${String(expected.message)}, but it succeeded`);
  assert.ok(isDbError(caught), `expected a database error, got ${String(caught)}`);
  if (typeof expected.message === "string") {
    assert.equal(caught.message, expected.message);
  } else {
    assert.match(caught.message, expected.message);
  }
  if (expected.code) {
    assert.equal(caught.code, expected.code);
  }
  return caught.detail?.startsWith("{") ? (JSON.parse(caught.detail) as Record<string, unknown>) : undefined;
}

/** SQLSTATE 42501 insufficient_privilege. */
export const PERMISSION_DENIED = { message: /^permission denied/, code: "42501" } as const;

/** Contract error helper: P0001 with the given snake_case message. */
export function contractError(message: string): { message: string; code: string } {
  return { message, code: "P0001" };
}
