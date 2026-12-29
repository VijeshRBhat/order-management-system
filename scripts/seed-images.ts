/**
 * Upload the sample product photos to Supabase Storage and link them to the
 * seeded products. Each file in supabase/seed-images is named after a product
 * SKU (credits: docs/IMAGE_CREDITS.md).
 *
 * Objects are stored at <productId>/<contentHash>.<ext>, so a changed photo
 * gets a new URL (no stale CDN or browser caches) and an unchanged one is
 * skipped. Idempotent. A product whose image was uploaded by an admin (any
 * path not created by this script) is left alone unless --force is passed.
 * Previous seed objects are not deleted.
 *   npm run seed:images [-- --force]
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/database.types";
import { PRODUCT_IMAGES_BUCKET } from "../src/lib/public-env";
import { readAdminEnv } from "./lib/seed-env";

const IMAGES_DIR = path.join(process.cwd(), "supabase", "seed-images");
const CONTENT_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

/** Paths this script has ever written: <id>/seed.<ext> (v1) or <id>/<12 hex>.<ext>. */
function isSeedPath(productId: string, imagePath: string): boolean {
  const prefix = `${productId}/`;
  if (!imagePath.startsWith(prefix)) return false;
  return /^(seed|[0-9a-f]{12})\.(jpg|jpeg|png|webp)$/.test(imagePath.slice(prefix.length));
}

async function main(): Promise<void> {
  const force = process.argv.includes("--force");
  const env = readAdminEnv();
  const supabase = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const files = (await readdir(IMAGES_DIR)).filter((f) => CONTENT_TYPES[path.extname(f).toLowerCase()]).sort();
  console.log(`Linking ${files.length} product images...`);
  const counts = { uploaded: 0, unchanged: 0, skipped: 0 };

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const sku = path.basename(file, path.extname(file)).toUpperCase();

    const { data: product, error: findError } = await supabase
      .from("products")
      .select("id, image_path")
      .eq("sku", sku)
      .maybeSingle();
    if (findError) throw new Error(`Looking up ${sku}: ${findError.message}`);
    if (!product) {
      console.log(`  skip      ${file} (no product with SKU ${sku})`);
      counts.skipped += 1;
      continue;
    }

    const bytes = await readFile(path.join(IMAGES_DIR, file));
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
    const objectPath = `${product.id}/${hash}${ext === ".jpeg" ? ".jpg" : ext}`;

    if (product.image_path === objectPath) {
      console.log(`  unchanged ${file}`);
      counts.unchanged += 1;
      continue;
    }
    if (product.image_path && !isSeedPath(product.id, product.image_path) && !force) {
      console.log(`  skip      ${file} (${sku} has an admin-uploaded image; use --force to replace)`);
      counts.skipped += 1;
      continue;
    }

    const { error: uploadError } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(objectPath, bytes, {
      contentType: CONTENT_TYPES[ext],
      cacheControl: "31536000",
      upsert: true,
    });
    if (uploadError) throw new Error(`Uploading ${file}: ${uploadError.message}`);

    const { error: updateError } = await supabase
      .from("products")
      .update({ image_path: objectPath })
      .eq("id", product.id);
    if (updateError) throw new Error(`Linking ${file}: ${updateError.message}`);

    console.log(`  uploaded  ${file} -> ${PRODUCT_IMAGES_BUCKET}/${objectPath}`);
    counts.uploaded += 1;
  }
  console.log(`Done: ${counts.uploaded} uploaded, ${counts.unchanged} unchanged, ${counts.skipped} skipped.`);
}

main().catch((error: unknown) => {
  console.error(`seed-images failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
