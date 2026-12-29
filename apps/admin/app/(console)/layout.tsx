import type { ReactNode } from "react";
import { requireAdminPage } from "@/lib/auth/session";
import { publicEnv } from "@/lib/public-env";
import { AdminMobileNav, AdminSidebar, type AdminNavProps } from "@/components/admin/admin-nav";
import { Container } from "@/components/layout/container";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { adminSignOutAction } from "@admin/lib/auth-actions";

/**
 * Admin console shell (sidebar on desktop, top bar + sheet on mobile). The role
 * check here keeps non-admins out of every console page; each page and server
 * action re-checks on its own (layouts do not re-run on every navigation, and
 * actions can be invoked directly).
 */
export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const { user } = await requireAdminPage("/");
  const nav: AdminNavProps = {
    email: user.email,
    name: user.displayName,
    storefrontUrl: publicEnv.storefrontUrl,
    signOutAction: adminSignOutAction,
  };

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="hidden w-64 shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:block">
        <div className="sticky top-0 h-dvh">
          <AdminSidebar {...nav} />
        </div>
      </aside>
      <AdminMobileNav {...nav} />
      <main id="main-content" tabIndex={-1} className="relative min-w-0 flex-1 focus:outline-none">
        <div aria-hidden="true" className="bg-aurora pointer-events-none absolute inset-x-0 top-0 h-72 opacity-40" />
        {/* Desktop theme switch, top-right; on mobile it sits in the top bar. */}
        <Container className="pointer-events-none absolute inset-x-0 top-2 z-10 hidden justify-end lg:flex">
          <span className="pointer-events-auto">
            <ThemeToggle />
          </span>
        </Container>
        <Container className="relative space-y-8 py-8 sm:py-10">{children}</Container>
      </main>
    </div>
  );
}
