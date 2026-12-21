"use client";

/**
 * The account menu at the bottom of the new sidebar (UI revamp S2, US-A6):
 * my profile, the look, the theme, member view, About and sign out. The
 * person's name is the button.
 */

import { useTheme } from "next-themes";
import { ChevronsUpDown, Info, LogOut, UserRound, LayoutDashboard } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";
import type { UiLook } from "@/lib/ui-look/types";

export function initialsOf(name?: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function AccountMenu({
  name,
  phone,
  avatarUrl,
  onNavigate,
  onSignOut,
  showMemberView = true,
}: {
  /** Off in the member area, where "Member view" is where you already are. */
  showMemberView?: boolean;
  name?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  onNavigate: (href: string) => void;
  onSignOut: () => void;
}) {
  const { look, canChoose, chooseLook } = useUiLook();
  const { theme, setTheme } = useTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-sidebar-accent/40 focus-visible:outline-2 focus-visible:outline-sidebar-ring"
          aria-label={`Account menu for ${name ?? "you"}`}
        >
          <span
            aria-hidden
            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-sidebar-primary"
          >
            {avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-sm font-bold text-sidebar-primary-foreground">{initialsOf(name)}</span>
            )}
          </span>
          <span className="min-w-0 flex-1 text-sm">
            <span className="block truncate font-medium text-sidebar-foreground">{name}</span>
            {phone && <span className="block truncate text-xs text-sidebar-foreground/60">{phone}</span>}
          </span>
          <ChevronsUpDown aria-hidden className="h-4 w-4 text-sidebar-foreground/50" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-64">
        <DropdownMenuLabel className="truncate">{name}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => onNavigate("/profile")}>
          <UserRound className="mr-2 h-4 w-4" />
          My profile
        </DropdownMenuItem>
        {showMemberView && (
          <DropdownMenuItem onClick={() => onNavigate("/dashboard")}>
            <LayoutDashboard className="mr-2 h-4 w-4" />
            Member view
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={() => onNavigate("/about")}>
          <Info className="mr-2 h-4 w-4" />
          About
        </DropdownMenuItem>
        {canChoose && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Look</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={look} onValueChange={(value) => chooseLook(value as UiLook)}>
              <DropdownMenuRadioItem value="classic">Classic</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="new">New</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </>
        )}
        {theme && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Theme</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
              <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="system">Same as this device</DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={onSignOut}>
          <LogOut className="mr-2 h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
