import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireAdminPage } from "@/lib/auth/session";
import { AdminMobileNav, AdminSidebar } from "@/components/admin/admin-nav";
import { Container } from "@/components/layout/container";

export const metadata: Metadata = {
  title: { template: "%s · Admin", default: "Admin" },
  robots: { index: false, follow: false },
};

/**
 * Admin dashboard shell (sidebar on desktop, top bar + sheet on mobile), rendered
 * inside the root layout's header and <main>. The role check here keeps non-admins
 * out of every admin page; each page and server action re-checks on its own
 * (layouts do not re-run on every navigation, and actions can be invoked directly).
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdminPage("/admin");

  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col lg:flex-row">
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:block">
        <div className="sticky top-16 h-[calc(100dvh-4rem)]">
          <AdminSidebar />
        </div>
      </aside>
      <AdminMobileNav />
      <div className="relative min-w-0 flex-1">
        <div aria-hidden="true" className="bg-aurora pointer-events-none absolute inset-x-0 top-0 h-72 opacity-40" />
        <Container className="relative space-y-8 py-8 sm:py-10">
          {children}
        </Container>
      </div>
    </div>
  );
}
