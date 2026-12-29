/**
 * Upload the sample product images to Supabase Storage and link them to the
 * seeded products. Each file in supabase/seed-images is named after a product
 * SKU. Idempotent: re-running overwrites the same object path.
 *   npm run seed:images
 */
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

async function main(): Promise<void> {
  const env = readAdminEnv();
  const supabase = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const files = (await readdir(IMAGES_DIR)).filter((f) => CONTENT_TYPES[path.extname(f).toLowerCase()]);
  console.log(`Uploading ${files.length} product images...`);

  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const sku = path.basename(file, path.extname(file)).toUpperCase();

    const { data: product, error: findError } = await supabase
      .from("products")
      .select("id")
      .eq("sku", sku)
      .maybeSingle();
    if (findError) throw new Error(`Looking up ${sku}: ${findError.message}`);
    if (!product) {
      console.log(`  skip      ${file} (no product with SKU ${sku})`);
      continue;
    }

    const objectPath = `${product.id}/seed${ext}`;
    const { error: uploadError } = await supabase.storage
      .from(PRODUCT_IMAGES_BUCKET)
      .upload(objectPath, await readFile(path.join(IMAGES_DIR, file)), {
        contentType: CONTENT_TYPES[ext],
        upsert: true,
      });
    if (uploadError) throw new Error(`Uploading ${file}: ${uploadError.message}`);

    const { error: updateError } = await supabase
      .from("products")
      .update({ image_path: objectPath })
      .eq("id", product.id);
    if (updateError) throw new Error(`Linking ${file}: ${updateError.message}`);

    console.log(`  uploaded  ${file} -> ${PRODUCT_IMAGES_BUCKET}/${objectPath}`);
  }
  console.log("Done.");
}

main().catch((error: unknown) => {
  console.error(`seed-images failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
