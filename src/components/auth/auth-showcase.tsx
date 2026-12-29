import { CreditCard, History } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export interface ShowcaseProduct {
  id: string;
  name: string;
  imageUrl: string;
}

const PERKS = [
  { icon: History, text: "Full status history on every order" },
  { icon: CreditCard, text: "Secure payment by Stripe (test mode)" },
] as const;

/**
 * Image panel beside the auth forms (desktop only), showing a real product
 * from the catalogue. Falls back to a plain panel when no product image exists.
 */
export function AuthShowcase({ product }: { product: ShowcaseProduct | null }) {
  return (
    <aside
      aria-label="About FastCart"
      className="relative hidden overflow-hidden bg-surface lg:block"
    >
      {product ? (
        <Image
          src={product.imageUrl}
          alt={product.name}
          fill
          priority
          sizes="50vw"
          className="object-cover"
        />
      ) : null}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent"
      />
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 p-10 text-white">
        <p className="max-w-md text-3xl font-semibold tracking-tight text-balance">
          Everyday goods, checked out in a few clicks.
        </p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85">
          {PERKS.map(({ icon: Icon, text }) => (
            <li key={text} className="inline-flex items-center gap-1.5">
              <Icon className="size-4" aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
        {product ? (
          <p className="text-xs text-white/70">
            Pictured:{" "}
            <Link
              href={`/products/${product.id}`}
              className="rounded-sm underline underline-offset-4 hover:text-white focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
            >
              {product.name}
            </Link>
          </p>
        ) : null}
      </div>
    </aside>
  );
}
