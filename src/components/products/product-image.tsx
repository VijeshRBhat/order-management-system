import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Square product image on a soft tinted surface. Images are served straight
 * from the public Supabase Storage bucket (`unoptimized`), so no next.config
 * remotePatterns are needed.
 *
 * `zoom` scales the image when an ancestor with the `group` class is hovered.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
  zoom = false,
  className,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
  zoom?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative aspect-square w-full overflow-hidden rounded-xl bg-linear-to-br from-muted via-muted to-accent/60",
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          className={cn(
            "object-cover",
            zoom &&
              "transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] motion-reduce:transform-none",
          )}
        />
      ) : (
        <div className="flex h-full items-center justify-center text-muted-foreground/60">
          <ImageIcon aria-hidden="true" className="size-1/4 max-h-12 max-w-12" strokeWidth={1.5} />
          <span className="sr-only">No image for {alt}</span>
        </div>
      )}
    </div>
  );
}
