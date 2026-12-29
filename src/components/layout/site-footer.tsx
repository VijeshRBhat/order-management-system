import { Container } from "@/components/layout/container";

/** Placeholder policy labels (plain text, not links: there are no policy pages). */
const FOOTER_LABELS = ["Privacy Policy", "Terms of Use", "Sales Policy", "Legal", "Site Map"] as const;

/** Minimal footer: copyright line plus policy labels. */
export function SiteFooter() {
  return (
    <footer className="mt-12 border-t">
      <Container className="flex flex-col items-center gap-2 py-4 text-xs text-muted-foreground sm:flex-row sm:justify-between">
        <p>© {new Date().getFullYear()} FastCart. All rights reserved.</p>
        <ul className="flex flex-wrap justify-center divide-x divide-border">
          {FOOTER_LABELS.map((label) => (
            <li key={label} className="px-3 first:pl-0 last:pr-0">
              {label}
            </li>
          ))}
        </ul>
      </Container>
    </footer>
  );
}
