"use client";

import { ExternalLink, LogOut, Package, UserRound } from "lucide-react";
import Link from "next/link";
import { useCart } from "@/components/cart/cart-provider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface UserMenuProps {
  displayName: string | null;
  email: string;
  isAdmin: boolean;
  /** External admin app URL; the admin item is shown only to admins when this is set. */
  adminUrl?: string | null;
  signOutAction: () => Promise<void>;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/**
 * Account dropdown. The admin item is a convenience only; the admin app
 * verifies the role server-side.
 */
export function UserMenu({ displayName, email, isAdmin, adminUrl, signOutAction }: UserMenuProps) {
  const { clear: clearCart } = useCart();
  const name = displayName ?? email;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="rounded-full p-0">
          <Avatar className="size-8">
            <AvatarFallback className="bg-foreground text-[11px] font-semibold text-background">
              {initialsOf(name)}
            </AvatarFallback>
          </Avatar>
          <span className="sr-only">Account menu, signed in as {name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-lg p-1.5 shadow-lift">
        <DropdownMenuLabel className="px-2 py-2 font-normal">
          <p className="truncate text-sm font-medium text-foreground">{name}</p>
          {displayName ? <p className="truncate text-xs text-muted-foreground">{email}</p> : null}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem asChild className="px-2 py-1.5">
            <Link href="/orders">
              <Package aria-hidden="true" />
              My orders
            </Link>
          </DropdownMenuItem>
          {isAdmin && adminUrl ? (
            <DropdownMenuItem asChild className="px-2 py-1.5">
              <a href={adminUrl} rel="noopener">
                <UserRound aria-hidden="true" />
                Admin dashboard
                <ExternalLink aria-hidden="true" className="ml-auto size-3.5 text-muted-foreground" />
                <span className="sr-only">(opens the admin app)</span>
              </a>
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {/* POST form submit; the menu stays open so the submission is not interrupted by unmounting.
            The cart lives in localStorage, so empty it to stop it carrying over to the next account. */}
        <form action={signOutAction} onSubmit={clearCart}>
          <DropdownMenuItem asChild className="w-full px-2 py-1.5" onSelect={(event) => event.preventDefault()}>
            <button type="submit">
              <LogOut aria-hidden="true" />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
