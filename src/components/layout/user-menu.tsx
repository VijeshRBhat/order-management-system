"use client";

import { LayoutDashboard, LogOut, Package } from "lucide-react";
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
  signOutAction: () => Promise<void>;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/[\s@._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

export function UserMenu({ displayName, email, isAdmin, signOutAction }: UserMenuProps) {
  const { clear: clearCart } = useCart();
  const name = displayName ?? email;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="rounded-full p-0">
          <Avatar className="size-8">
            <AvatarFallback className="bg-brand-gradient text-xs font-semibold text-brand-foreground">
              {initialsOf(name)}
            </AvatarFallback>
          </Avatar>
          <span className="sr-only">Account menu, signed in as {name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-xl p-1.5 shadow-lift">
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
          {isAdmin ? (
            <DropdownMenuItem asChild className="px-2 py-1.5">
              <Link href="/admin">
                <LayoutDashboard aria-hidden="true" />
                Admin dashboard
              </Link>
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
