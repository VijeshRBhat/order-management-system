import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export interface DetailSection {
  title: string;
  body: ReactNode;
  defaultOpen?: boolean;
}

/**
 * Disclosure list for product information, built on native <details> so it is
 * keyboard- and screen-reader-accessible without client JavaScript.
 */
export function ProductDetails({ sections }: { sections: readonly DetailSection[] }) {
  return (
    <div className="divide-y border-y">
      {sections.map(({ title, body, defaultOpen }) => (
        <details key={title} open={defaultOpen} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&::-webkit-details-marker]:hidden">
            {title}
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
            />
          </summary>
          <div className="pb-5 text-sm leading-relaxed text-muted-foreground">{body}</div>
        </details>
      ))}
    </div>
  );
}
