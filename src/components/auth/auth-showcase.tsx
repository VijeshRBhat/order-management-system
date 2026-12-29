import { Leaf, Lock, Package, Sparkles, History } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";

const TILES = [
  { icon: Package, label: "Ceramic pour-over", price: "Small batch", className: "translate-y-4" },
  { icon: Leaf, label: "Linen throw", price: "Natural fibres", className: "" },
  { icon: Sparkles, label: "Brass desk lamp", price: "Made to last", className: "translate-y-7" },
] as const;

const PERKS = [
  { icon: History, text: "Full status history on every order" },
  { icon: Lock, text: "Secure checkout with Stripe" },
] as const;

/** Decorative brand panel beside the auth forms. Purely presentational. */
export function AuthShowcase() {
  return (
    <aside
      aria-label="About Parcel"
      className="relative hidden h-full min-h-[38rem] overflow-hidden rounded-3xl border bg-card shadow-lift lg:flex lg:flex-col lg:justify-between lg:p-10"
    >
      <div aria-hidden="true" className="bg-aurora absolute inset-0" />
      <div aria-hidden="true" className="bg-dots absolute inset-0 [mask-image:radial-gradient(70%_60%_at_50%_40%,black,transparent)]" />

      <div className="relative space-y-4">
        <LogoMark className="size-10" />
        <h2 className="max-w-sm text-3xl font-semibold tracking-tight text-balance">
          Thoughtfully made goods, <span className="text-gradient">delivered.</span>
        </h2>
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          Sign in to check out in seconds, follow every order from payment to fulfilment, and revisit past orders any time.
        </p>
      </div>

      <div aria-hidden="true" className="relative grid grid-cols-3 gap-4 py-8">
        {TILES.map(({ icon: Icon, label, price, className }, index) => (
          <div
            key={label}
            className={`animate-fade-up rounded-2xl border bg-background/70 p-3 shadow-soft backdrop-blur ${className}`}
            style={{ animationDelay: `${150 + index * 120}ms` }}
          >
            <div className="flex aspect-square items-center justify-center rounded-xl bg-brand-gradient text-brand-foreground">
              <Icon className="size-8 opacity-90" />
            </div>
            <p className="mt-3 truncate text-xs font-medium">{label}</p>
            <p className="truncate text-[11px] text-muted-foreground">{price}</p>
          </div>
        ))}
      </div>

      <div className="relative space-y-6">
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted-foreground">
          {PERKS.map(({ icon: Icon, text }) => (
            <li key={text} className="inline-flex items-center gap-1.5">
              <Icon className="size-3.5 text-brand" aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
