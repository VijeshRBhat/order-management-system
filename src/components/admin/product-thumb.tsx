import { ImageIcon } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Small square product thumbnail for admin lists. Decorative: the product name is
 * always rendered next to it. Served straight from public storage (`unoptimized`).
 */
export function ProductThumb({ src, className }: { src: string | null; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted ring-1 ring-foreground/5",
        className,
      )}
    >
      {src ? (
        <Image src={src} alt="" fill sizes="48px" unoptimized className="object-cover" />
      ) : (
        <ImageIcon className="size-4 text-muted-foreground/70" />
      )}
    </span>
  );
}
