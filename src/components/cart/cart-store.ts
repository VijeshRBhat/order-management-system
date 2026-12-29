import { z } from "zod";
import { idSchema } from "@/domain/ids";
import { CART_LIMITS } from "@/domain/cart-limits";
import type { CartLineInput } from "@/domain/types";

const CART_STORAGE_KEY = "oms.cart.v1";

const EMPTY: readonly CartLineInput[] = Object.freeze([]);

/**
 * Over-limit quantities (e.g. edited by hand) are capped rather than dropped, so
 * the line stays visible and the cart can flag it against live stock.
 */
const storedLineSchema = z.object({
  productId: idSchema,
  quantity: z
    .number()
    .int()
    .min(1)
    .transform((quantity) => Math.min(quantity, CART_LIMITS.maxQuantityPerLine)),
});

type Listener = () => void;

/**
 * Client-side cart persisted to localStorage. Holds only product ids and
 * quantities — prices and availability are always read from the server.
 * Exposes subscribe/getSnapshot for React's useSyncExternalStore; snapshots
 * are immutable so React can compare them by reference.
 */
export class CartStore {
  private lines: readonly CartLineInput[] = EMPTY;
  private loaded = false;
  private readonly listeners = new Set<Listener>();

  constructor(private readonly key: string = CART_STORAGE_KEY) {}

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) window.addEventListener("storage", this.onStorage);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) window.removeEventListener("storage", this.onStorage);
    };
  };

  getSnapshot = (): readonly CartLineInput[] => {
    if (!this.loaded) {
      this.lines = this.read();
      this.loaded = true;
    }
    return this.lines;
  };

  getServerSnapshot = (): readonly CartLineInput[] => EMPTY;

  /** Add `quantity` units, capped at `max` (the units currently available) and the per-line limit. */
  add(productId: string, quantity: number, max: number = CART_LIMITS.maxQuantityPerLine): void {
    const current = this.getSnapshot();
    const existing = current.find((l) => l.productId === productId);
    if (!existing && current.length >= CART_LIMITS.maxLines) return;
    this.setQuantity(productId, (existing?.quantity ?? 0) + quantity, max);
  }

  setQuantity(
    productId: string,
    quantity: number,
    max: number = CART_LIMITS.maxQuantityPerLine,
  ): void {
    const capped = Math.min(Math.trunc(quantity), max, CART_LIMITS.maxQuantityPerLine);
    if (capped < 1) {
      this.remove(productId);
      return;
    }
    const current = this.getSnapshot();
    const next = current.some((l) => l.productId === productId)
      ? current.map((l) => (l.productId === productId ? { productId, quantity: capped } : l))
      : [...current, { productId, quantity: capped }];
    this.commit(next);
  }

  remove(productId: string): void {
    const current = this.getSnapshot();
    if (!current.some((l) => l.productId === productId)) return;
    this.commit(current.filter((l) => l.productId !== productId));
  }

  /** Drop every line for these products in one update (e.g. the items of a paid order). */
  removeProducts(productIds: readonly string[]): void {
    const drop = new Set(productIds);
    const current = this.getSnapshot();
    if (!current.some((l) => drop.has(l.productId))) return;
    this.commit(current.filter((l) => !drop.has(l.productId)));
  }

  clear(): void {
    if (this.getSnapshot().length === 0) return;
    this.commit(EMPTY);
  }

  private commit(next: readonly CartLineInput[]): void {
    this.lines = Object.freeze([...next]);
    this.write(this.lines);
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  /** Keep tabs in sync: another tab changed the cart. */
  private onStorage = (event: StorageEvent): void => {
    if (event.key !== null && event.key !== this.key) return;
    this.lines = this.read();
    this.emit();
  };

  /** Parse stored lines, dropping anything malformed instead of failing. */
  private read(): readonly CartLineInput[] {
    let raw: string | null;
    try {
      raw = window.localStorage.getItem(this.key);
    } catch {
      return EMPTY;
    }
    if (!raw) return EMPTY;

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return EMPTY;
    }
    if (!Array.isArray(parsed)) return EMPTY;

    const seen = new Set<string>();
    const lines: CartLineInput[] = [];
    for (const candidate of parsed) {
      const result = storedLineSchema.safeParse(candidate);
      if (!result.success || seen.has(result.data.productId)) continue;
      seen.add(result.data.productId);
      lines.push(result.data);
      if (lines.length === CART_LIMITS.maxLines) break;
    }
    return Object.freeze(lines);
  }

  private write(lines: readonly CartLineInput[]): void {
    try {
      if (lines.length === 0) window.localStorage.removeItem(this.key);
      else window.localStorage.setItem(this.key, JSON.stringify(lines));
    } catch {
      // Storage full or disabled (e.g. private mode): the cart still works for this tab.
    }
  }
}
