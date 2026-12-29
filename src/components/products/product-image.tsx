import Image from "next/image";

/**
 * Square product image. Images are served straight from the public Supabase
 * Storage bucket (`unoptimized`), so no next.config remotePatterns are needed.
 */
export function ProductImage({
  src,
  alt,
  sizes,
  priority = false,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  priority?: boolean;
}) {
  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-zinc-100">
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized
          className="object-cover"
        />
      ) : (
        <div className="flex h-full items-center justify-center text-sm text-zinc-500">
          <span>No image</span>
          <span className="sr-only"> for {alt}</span>
        </div>
      )}
    </div>
  );
}
