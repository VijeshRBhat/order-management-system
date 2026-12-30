import type { ActionResult } from "@/lib/action-result";
import type { AbandonOutcome, CartLineInput, StorefrontProduct } from "@/domain/types";

/**
 * Server actions the cart UI depends on. The cart page injects the concrete
 * actions, so components never import from the route layer.
 */
export interface CartActions {
  loadProducts(productIds: string[]): Promise<ActionResult<StorefrontProduct[]>>;
  startCheckout(lines: CartLineInput[]): Promise<ActionResult<{ url: string }>>;
  abandonCheckout(orderId: string): Promise<ActionResult<{ outcome: AbandonOutcome }>>;
  retryCheckout(orderId: string): Promise<ActionResult<{ url: string }>>;
}
