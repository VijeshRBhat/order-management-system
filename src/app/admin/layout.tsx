import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminNav } from "@/components/admin/admin-nav";

export const metadata: Metadata = {
  title: { template: "%s · Admin", default: "Admin" },
  robots: { index: false, follow: false },
};

/**
 * Admin section shell, rendered inside the root layout's header and <main>.
 * The role check here keeps non-admins out of every admin page; each page and
 * server action re-checks on its own (layouts do not re-run on every
 * navigation, and actions can be invoked directly).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdminPage("/admin");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4 border-b border-zinc-200 pb-3">
        <p className="text-sm font-semibold tracking-tight">Admin</p>
        <AdminNav />
      </div>
      {children}
    </div>
  );
}
