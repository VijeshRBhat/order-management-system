"use client";

import { ShoppingBag } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/cart/cart-provider";
import { MiniCart, type MiniCartActions } from "@/components/cart/mini-cart";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

function CountBadge({ count }: { count: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {count > 0 ? (
        <motion.span
          key={count}
          aria-hidden="true"
          initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { scale: 0.4, opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 22 }}
          className="absolute -top-1 -right-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-gradient px-1 text-[10px] leading-none font-semibold text-brand-foreground tabular-nums shadow-soft ring-2 ring-background"
        >
          {count > 99 ? "99+" : count}
        </motion.span>
      ) : null}
    </AnimatePresence>
  );
}

const TRIGGER_CLASS = "relative size-10 rounded-full text-foreground [&_svg:not([class*='size-'])]:size-5";

/**
 * Header cart control. With `actions` (injected by the layout, since
 * components never import server actions) it opens a mini-cart sheet;
 * without them it is a plain link to /cart.
 */
export function CartLink({
  actions,
  signedIn = false,
}: {
  actions?: MiniCartActions;
  signedIn?: boolean;
}) {
  const { itemCount, hydrated } = useCart();
  const [open, setOpen] = useState(false);
  const count = hydrated ? itemCount : 0;
  const label = count === 1 ? "Cart, 1 item" : `Cart, ${count} items`;

  if (!actions) {
    return (
      <Button asChild variant="ghost" size="icon" className={TRIGGER_CLASS}>
        <Link href="/cart" aria-label={label}>
          <ShoppingBag aria-hidden="true" />
          <CountBadge count={count} />
        </Link>
      </Button>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} className={TRIGGER_CLASS}>
          <ShoppingBag aria-hidden="true" />
          <CountBadge count={count} />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        <SheetHeader className="border-b px-4 py-4">
          <SheetTitle className="text-lg font-semibold">Your cart</SheetTitle>
          <SheetDescription>
            {count === 0 ? "No items yet" : count === 1 ? "1 item" : `${count} items`}
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col pt-3">
          <MiniCart open={open} signedIn={signedIn} actions={actions} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
