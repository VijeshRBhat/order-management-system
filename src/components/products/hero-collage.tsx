"use client";

import { motion, useReducedMotion } from "motion/react";
import { ProductImage } from "@/components/products/product-image";
import { cn } from "@/lib/utils";

export type HeroCollageImage = { src: string; alt: string };

const TILES = [
  { className: "top-6 left-0 w-[58%] -rotate-6", delay: 0.1, float: 10 },
  { className: "top-0 right-0 w-[48%] rotate-6", delay: 0.22, float: -8 },
  { className: "bottom-0 left-[24%] w-[50%] rotate-2", delay: 0.34, float: 12 },
] as const;

/** Decorative floating collage of up to three product images for the home hero. */
export function HeroCollage({ images }: { images: readonly HeroCollageImage[] }) {
  const reduceMotion = useReducedMotion();

  return (
    <div aria-hidden="true" className="relative mx-auto aspect-square w-full max-w-md">
      <div className="bg-brand-gradient absolute inset-[18%] rounded-full opacity-30 blur-3xl" />
      {TILES.map((tile, index) => {
        const image = images[index];
        return (
          // CSS entrance (not motion's `initial`) so the server HTML is visible
          // without JavaScript and matches the client on hydration.
          <div
            key={tile.className}
            className={cn("absolute animate-fade-up", tile.className)}
            style={{ animationDelay: `${tile.delay}s` }}
          >
            <motion.div
              className="rounded-3xl border bg-card p-2 shadow-lift"
              animate={reduceMotion ? undefined : { y: [0, tile.float, 0] }}
              transition={{ duration: 7 + index, repeat: Infinity, ease: "easeInOut" }}
            >
              <ProductImage
                src={image?.src ?? null}
                alt={image?.alt ?? ""}
                sizes="260px"
                priority={index === 0}
                className="rounded-2xl"
              />
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
