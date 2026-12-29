import type { ReactNode } from "react";
import { AuthShowcase } from "@/components/auth/auth-showcase";
import { Container } from "@/components/layout/container";

/** Split layout for every auth page: form on the left, brand panel on the right (desktop only). */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate">
      <div aria-hidden="true" className="bg-aurora absolute inset-x-0 top-0 -z-10 h-96 opacity-60 lg:hidden" />
      <Container className="grid min-h-[calc(100dvh-4rem)] items-center gap-10 py-10 sm:py-16 lg:grid-cols-2 lg:py-10">
        <div className="flex justify-center">{children}</div>
        <AuthShowcase />
      </Container>
    </div>
  );
}
