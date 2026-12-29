import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { isId } from "@/domain/ids";
import { CartView } from "@/components/cart/cart-view";
import { Container } from "@/components/layout/container";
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
    <Container className="py-10 sm:py-14">
      <section aria-labelledby="cart-heading" className="flex flex-col gap-8">
        <header className="flex flex-col gap-3 animate-fade-up">
          <Link
            href="/"
            className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Continue shopping
          </Link>
          <h1 id="cart-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Your cart
          </h1>
        </header>
        <CartView
          signedIn={user !== null}
          abandonedOrderId={abandonedOrderId}
          actions={CART_ACTIONS}
        />
      </section>
    </Container>
  );
}
