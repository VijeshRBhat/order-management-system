import "server-only";
import { cache } from "react";
import { isId } from "@/domain/ids";
import type { StorefrontProduct } from "@/domain/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

/** Active product by id, or null for malformed/unknown/inactive ids. Memoised per request. */
export const loadProduct = cache(async (id: string): Promise<StorefrontProduct | null> => {
  if (!isId(id)) return null;
  return new CatalogRepository(await createSupabaseServerClient()).getById(id);
});
