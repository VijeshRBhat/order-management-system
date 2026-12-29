"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** POST-only (form submission) so sign-out cannot be triggered by a cross-site link or prefetch. */
export async function signOutAction(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  if (error) console.error("[auth] sign-out failed", { code: error.code, status: error.status });
  revalidatePath("/", "layout");
  redirect("/");
}
