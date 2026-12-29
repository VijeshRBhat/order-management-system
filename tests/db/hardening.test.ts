import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { TestDatabase } from "./harness";

let db: TestDatabase;

before(async () => {
  db = await TestDatabase.create();
});

after(async () => {
  await db.close();
});

describe("function privileges for future migrations", () => {
  test("a function created after the migrations is not executable by API roles", async () => {
    await db.pg.exec(
      "create function public.future_definer_fn() returns int language sql security definer as $$ select 1 $$",
    );
    const { rows } = await db.pg.query<{ anon: boolean; authenticated: boolean }>(
      `select has_function_privilege('anon', 'public.future_definer_fn()', 'execute') as anon,
              has_function_privilege('authenticated', 'public.future_definer_fn()', 'execute') as authenticated`,
    );
    assert.deepEqual(rows[0], { anon: false, authenticated: false });
  });

  test("the email-sync trigger function is not callable through the API", async () => {
    const { rows } = await db.pg.query<{ anon: boolean; authenticated: boolean }>(
      `select has_function_privilege('anon', 'public.handle_user_email_change()', 'execute') as anon,
              has_function_privilege('authenticated', 'public.handle_user_email_change()', 'execute') as authenticated`,
    );
    assert.deepEqual(rows[0], { anon: false, authenticated: false });
  });
});

describe("profile email sync", () => {
  test("changing the auth email updates the profile", async () => {
    const user = await db.createUser();
    await db.pg.query("update auth.users set email = 'changed@example.test' where id = $1", [user.id]);
    const { rows } = await db.pg.query<{ email: string }>(
      "select email from public.profiles where id = $1",
      [user.id],
    );
    assert.equal(rows[0].email, "changed@example.test");
  });

  test("unrelated auth.users updates leave the profile alone", async () => {
    const user = await db.createUser();
    await db.pg.query(
      `update auth.users set raw_user_meta_data = '{"display_name":"x"}' where id = $1`,
      [user.id],
    );
    const { rows } = await db.pg.query<{ email: string }>(
      "select email from public.profiles where id = $1",
      [user.id],
    );
    assert.equal(rows[0].email, user.email);
  });
});
