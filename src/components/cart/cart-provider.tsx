"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { CartLineInput } from "@/domain/types";
import { CartStore } from "@/components/cart/cart-store";

export interface CartContextValue {
  lines: readonly CartLineInput[];
  /** Total units across all lines. */
  itemCount: number;
  /** False during server render / hydration, before localStorage has been read. */
  hydrated: boolean;
  quantityOf(productId: string): number;
  add(productId: string, quantity: number, max?: number): void;
  setQuantity(productId: string, quantity: number, max?: number): void;
  remove(productId: string): void;
  removeProducts(productIds: readonly string[]): void;
  clear(): void;
}

const CartContext = createContext<CartContextValue | null>(null);

const noopSubscribe = () => () => {};

export function CartProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new CartStore());
  const lines = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      hydrated,
      quantityOf: (productId) => lines.find((l) => l.productId === productId)?.quantity ?? 0,
      add: (productId, quantity, max) => store.add(productId, quantity, max),
      setQuantity: (productId, quantity, max) => store.setQuantity(productId, quantity, max),
      remove: (productId) => store.remove(productId),
      removeProducts: (productIds) => store.removeProducts(productIds),
      clear: () => store.clear(),
    }),
    [lines, hydrated, store],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used inside <CartProvider>");
  return context;
}
