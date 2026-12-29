import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { expectDbError, PERMISSION_DENIED, TestDatabase, type CreatedProduct, type CreatedUser } from "./harness";

interface StorefrontRow {
  id: string;
  sku: string;
  available: number;
  category_slug: string | null;
  category_name: string | null;
}

let db: TestDatabase;
let customer: CreatedUser;
let admin: CreatedUser;
let categorised: CreatedProduct;
let uncategorised: CreatedProduct;
let bagsId: string;
let homeId: string;

before(async () => {
  db = await TestDatabase.create();
  [customer, admin] = await Promise.all([db.createUser(), db.createUser("admin")]);
  const { rows } = await db.pg.query<{ id: string; slug: string }>(
    `insert into public.categories (slug, name, sort_order)
     values ('bags', 'Bags', 2), ('home-kitchen', 'Home & Kitchen', 1)
     returning id, slug`,
  );
  bagsId = rows.find((r) => r.slug === "bags")!.id;
  homeId = rows.find((r) => r.slug === "home-kitchen")!.id;
  categorised = await db.createProduct({ stock: 4 });
  uncategorised = await db.createProduct({ stock: 2 });
  await db.pg.query("update public.products set category_id = $1 where id = $2", [bagsId, categorised.id]);
});

after(async () => {
  await db.close();
});

async function categoryOf(productId: string): Promise<string | null> {
  const { rows } = await db.pg.query<{ category_id: string | null }>(
    "select category_id from public.products where id = $1",
    [productId],
  );
  return rows[0].category_id;
}

describe("categories table", () => {
  test("anon reads categories", async () => {
    const rows = await db.asAnon(
      async (tx) => (await tx.query<{ slug: string }>("select slug from public.categories order by sort_order")).rows,
    );
    assert.deepEqual(rows.map((r) => r.slug), ["home-kitchen", "bags"]);
  });

  test("anon cannot insert, update or delete", async () => {
    await expectDbError(
      db.asAnon((tx) => tx.query("insert into public.categories (slug, name) values ('x', 'X')")),
      PERMISSION_DENIED,
    );
    await expectDbError(
      db.asAnon((tx) => tx.query("update public.categories set name = 'X'")),
      PERMISSION_DENIED,
    );
    await expectDbError(db.asAnon((tx) => tx.query("delete from public.categories")), PERMISSION_DENIED);
  });

  test("customers cannot insert and their updates/deletes match no rows", async () => {
    await expectDbError(
      db.asCustomer(customer.id, (tx) => tx.query("insert into public.categories (slug, name) values ('x', 'X')")),
      { message: /row-level security/ },
    );
    const updated = await db.asCustomer(customer.id, (tx) => tx.query("update public.categories set name = 'X'"));
    assert.equal(updated.affectedRows, 0);
    const deleted = await db.asCustomer(customer.id, (tx) => tx.query("delete from public.categories"));
    assert.equal(deleted.affectedRows, 0);
  });

  test("admins can create and rename categories", async () => {
    await db.asCustomer(admin.id, async (tx) => {
      await tx.query("insert into public.categories (slug, name) values ('prints-art', 'Prints & Art')");
      const res = await tx.query("update public.categories set name = 'Prints' where slug = 'prints-art'");
      assert.equal(res.affectedRows, 1);
      // Rolled back with the transaction below.
      throw new Error("rollback");
    }).catch((error: unknown) => {
      if (!(error instanceof Error && error.message === "rollback")) throw error;
    });
  });

  test("slug must be lowercase kebab-case", async () => {
    await expectDbError(db.pg.query("insert into public.categories (slug, name) values ('Bad Slug', 'Bad')"), {
      message: /categories_slug_check/,
    });
  });

  test("a category with products cannot be deleted", async () => {
    await expectDbError(db.pg.query("delete from public.categories where id = $1", [bagsId]), {
      message: /foreign key/,
    });
  });
});

describe("storefront function", () => {
  test("returns the product's category, or null when unassigned", async () => {
    const rows = await db.asAnon(
      async (tx) =>
        (
          await tx.query<StorefrontRow>(
            "select id, sku, available, category_slug, category_name from public.get_storefront_products()",
          )
        ).rows,
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    assert.deepEqual(byId.get(categorised.id), {
      id: categorised.id,
      sku: categorised.sku,
      available: 4,
      category_slug: "bags",
      category_name: "Bags",
    });
    assert.equal(byId.get(uncategorised.id)?.category_slug, null);
    assert.equal(byId.get(uncategorised.id)?.category_name, null);
  });

  test("is callable by anon and authenticated only", async () => {
    const { rows } = await db.pg.query<{ anon: boolean; auth: boolean; pub: boolean }>(
      `select has_function_privilege('anon', 'public.get_storefront_products(uuid[])', 'execute') as anon,
              has_function_privilege('authenticated', 'public.get_storefront_products(uuid[])', 'execute') as auth,
              exists (
                select 1 from pg_proc p, aclexplode(p.proacl) a
                where p.proname = 'get_storefront_products' and a.grantee = 0
              ) as pub`,
    );
    assert.deepEqual(rows[0], { anon: true, auth: true, pub: false });
  });
});

describe("assigning a category to a product", () => {
  test("admins can set and clear category_id", async () => {
    await db.asCustomer(admin.id, async (tx) => {
      const res = await tx.query("update public.products set category_id = $1 where id = $2", [
        homeId,
        uncategorised.id,
      ]);
      assert.equal(res.affectedRows, 1);
    });
    assert.equal(await categoryOf(uncategorised.id), homeId);
    await db.asCustomer(admin.id, (tx) =>
      tx.query("update public.products set category_id = null where id = $1", [uncategorised.id]),
    );
    assert.equal(await categoryOf(uncategorised.id), null);
  });

  test("customers cannot change a product's category", async () => {
    const res = await db.asCustomer(customer.id, (tx) =>
      tx.query("update public.products set category_id = $1 where id = $2", [homeId, categorised.id]),
    );
    assert.equal(res.affectedRows, 0);
    assert.equal(await categoryOf(categorised.id), bagsId);
  });

  test("anon cannot change a product's category", async () => {
    await expectDbError(
      db.asAnon((tx) => tx.query("update public.products set category_id = $1 where id = $2", [homeId, categorised.id])),
      PERMISSION_DENIED,
    );
  });
});
