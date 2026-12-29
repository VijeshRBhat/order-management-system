"use client";

import { Expand, ImageIcon, X } from "lucide-react";
import Image from "next/image";
import { Dialog } from "radix-ui";
import { useState, type PointerEvent } from "react";
import { cn } from "@/lib/utils";

/**
 * Product hero image. On devices with a fine pointer the image zooms towards
 * the cursor on hover; clicking (or Enter/Space) opens a full-screen lightbox.
 * Images come from the public Supabase Storage bucket (`unoptimized`).
 */
export function ProductGallery({ src, alt }: { src: string | null; alt: string }) {
  const [origin, setOrigin] = useState("50% 50%");
  const [zooming, setZooming] = useState(false);

  if (!src) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-lg bg-muted text-muted-foreground/60">
        <ImageIcon aria-hidden="true" className="size-12" strokeWidth={1.25} />
        <span className="sr-only">No image available for {alt}</span>
      </div>
    );
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
  }

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button
          type="button"
          aria-label={`Enlarge image of ${alt}`}
          onPointerEnter={(event) => event.pointerType === "mouse" && setZooming(true)}
          onPointerLeave={() => setZooming(false)}
          onPointerMove={onPointerMove}
          className="group relative block aspect-square w-full cursor-zoom-in overflow-hidden rounded-lg bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <Image
            src={src}
            alt={alt}
            fill
            priority
            unoptimized
            sizes="(min-width: 1024px) 55vw, 100vw"
            style={{ transformOrigin: origin }}
            className={cn(
              "object-cover transition-transform duration-300 ease-out motion-reduce:transition-none",
              zooming && "scale-[1.8] motion-reduce:scale-100",
            )}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm backdrop-blur transition-opacity group-hover:opacity-0"
          >
            <Expand className="size-3.5" />
            Click to enlarge
          </span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/85 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none sm:p-10 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0">
          <Dialog.Title className="sr-only">{alt}</Dialog.Title>
          <Dialog.Description className="sr-only">
            Full-size product image. Press Escape to close.
          </Dialog.Description>
          <div className="relative h-full max-h-[90dvh] w-full max-w-5xl">
            <Image src={src} alt={alt} fill unoptimized sizes="100vw" className="object-contain" />
          </div>
          <Dialog.Close
            aria-label="Close image"
            className="absolute top-4 right-4 inline-flex size-11 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <X className="size-5" aria-hidden="true" />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
