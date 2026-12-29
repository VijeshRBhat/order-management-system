import { ImageIcon } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";

const ASPECTS = {
  portrait: "aspect-[4/5]",
  square: "aspect-square",
  landscape: "aspect-[4/3]",
} as const;

interface ProductMediaProps {
  src: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  /** Scale the image when an ancestor `.group` is hovered. */
  zoom?: boolean;
  aspect?: keyof typeof ASPECTS;
  className?: string;
  imageClassName?: string;
}

/**
 * Product photo on a neutral surface, optimised through next/image (the
 * Supabase Storage host must be listed in next.config `images.remotePatterns`).
 * Falls back to a quiet placeholder when the product has no image.
 */
export function ProductMedia({
  src,
  alt,
  sizes,
  priority = false,
  zoom = false,
  aspect = "portrait",
  className,
  imageClassName,
}: ProductMediaProps) {
  return (
    <div className={cn("relative w-full overflow-hidden rounded-md bg-surface", ASPECTS[aspect], className)}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className={cn(
            "object-cover",
            zoom &&
              "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04] motion-reduce:transform-none",
            imageClassName,
          )}
        />
      ) : (
        <div className="flex h-full items-center justify-center text-muted-foreground/50">
          <ImageIcon aria-hidden="true" className="size-10" strokeWidth={1.25} />
          <span className="sr-only">No image for {alt}</span>
        </div>
      )}
    </div>
  );
}
