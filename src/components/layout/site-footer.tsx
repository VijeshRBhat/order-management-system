import { Container } from "@/components/layout/container";

/** Minimal footer: copyright line only. */
export function SiteFooter() {
  return (
    <footer className="mt-12 border-t">
      <Container className="py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} FastCart. All rights reserved.
      </Container>
    </footer>
  );
}
