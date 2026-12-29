import type { Metadata } from "next";
import { isId } from "@/domain/ids";
import { CartView } from "@/components/cart/cart-view";
import { getSessionUser } from "@/lib/auth/session";
import type { CartActions } from "@/components/cart/cart-actions";
import { abandonCheckoutAction, startCheckoutAction } from "../checkout/actions";
import { loadCartProductsAction } from "./actions";

export const metadata: Metadata = { title: "Your cart" };

const CART_ACTIONS: CartActions = {
  loadProducts: loadCartProductsAction,
  startCheckout: startCheckoutAction,
  abandonCheckout: abandonCheckoutAction,
};

type PageProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function CartPage({ searchParams }: PageProps) {
  const [params, user] = await Promise.all([searchParams, getSessionUser()]);
  const orderId = typeof params.order_id === "string" ? params.order_id : null;
  const abandonedOrderId =
    params.checkout === "cancelled" && orderId && isId(orderId)
      ? orderId
      : null;

  return (
    <section aria-labelledby="cart-heading" className="flex flex-col gap-6">
      <h1 id="cart-heading" className="text-2xl font-semibold text-zinc-900">
        Your cart
      </h1>
      <CartView signedIn={user !== null} abandonedOrderId={abandonedOrderId} actions={CART_ACTIONS} />
    </section>
  );
}
