import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import { AuthShowcase, type ShowcaseProduct } from "@/components/auth/auth-showcase";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CatalogRepository } from "@/repositories/catalog-repository";

/** A real catalogue photo for the image panel; decorative, so failures fall back to none. */
async function loadShowcaseProduct(): Promise<ShowcaseProduct | null> {
  try {
    const products = await new CatalogRepository(await createSupabaseServerClient()).listActive();
    const withImage = products.find((product) => product.imageUrl && product.available > 0)
      ?? products.find((product) => product.imageUrl);
    return withImage?.imageUrl
      ? { id: withImage.id, name: withImage.name, imageUrl: withImage.imageUrl }
      : null;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

/** Split layout for every auth page: form on the left, product photo on the right (desktop only). */
export default async function AuthLayout({ children }: { children: ReactNode }) {
  const product = await loadShowcaseProduct();
  return (
    <div className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-2">
      <div className="flex items-start justify-center px-4 py-12 sm:px-6 sm:py-16 lg:items-center lg:px-12">
        {children}
      </div>
      <AuthShowcase product={product} />
    </div>
  );
}
