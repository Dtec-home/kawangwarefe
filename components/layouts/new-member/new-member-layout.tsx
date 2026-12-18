"use client";

/**
 * The new member look (UI revamp S4, ADR-0028), US-D1 to US-D5.
 *
 * - Phone: a bottom bar with Home, History, Give (in the middle), Pledges and
 *   Me. "Me" opens a sheet with my own pages, getting involved, the church
 *   pages, Help, the look and the theme, and Sign out.
 * - Computer: the same places in a sidebar, my name at the bottom.
 * - Help is in the header on every screen, phone included.
 * - The church name comes from the church profile (the receipts' name).
 *
 * Same URLs as the classic look: only the frame changes.
 */

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQuery } from "@apollo/client/react";
import { gql } from "@apollo/client";
import { useTheme } from "next-themes";
import { CircleUserRound, LogOut } from "lucide-react";
import { toast } from "sonner";

import { HelpButton } from "@/components/help/HelpButton";
import { AccountMenu, initialsOf } from "@/components/layouts/new-admin/account-menu";
import { NewNavLink, NewNavSections } from "@/components/layouts/new-admin/new-nav-list";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth/auth-context";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { NO_BADGES } from "@/lib/navigation/use-nav-badges";
import {
  NEW_MEMBER_NAV,
  currentMemberHref,
  navEntry,
  newMemberSections,
  resolvePlacement,
  visiblePlacements,
  type ResolvedNavItem,
} from "@/lib/navigation/registry";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";
import type { UiLook } from "@/lib/ui-look/types";

export const GET_CHURCH_NAME = gql`
  query GetChurchName {
    churchProfile {
      displayName
    }
  }
`;
export const FALLBACK_CHURCH_NAME = "SDA Kawangware";

export function useChurchName(): string {
  const { data } = useQuery<{ churchProfile: { displayName: string } | null }>(GET_CHURCH_NAME, {
    errorPolicy: "ignore",
    fetchPolicy: "cache-first",
  });
  return data?.churchProfile?.displayName || FALLBACK_CHURCH_NAME;
}

export function NewMemberLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { user, logout } = useAuth();
  const viewer = useUserRole();
  const churchName = useChurchName();
  const [meOpen, setMeOpen] = useState(false);

  const roleViewer = viewer.loading ? null : viewer;
  const main = visiblePlacements(NEW_MEMBER_NAV.main, roleViewer, "new");
  const bottom = visiblePlacements(NEW_MEMBER_NAV.bottom, roleViewer, "new");
  const sections = newMemberSections(roleViewer);
  const current = currentMemberHref(pathname);
  const help = resolvePlacement({ id: "member.help" }, "new");

  const navigate = (href: string) => {
    setMeOpen(false);
    router.push(href);
  };
  const signOut = async () => {
    setMeOpen(false);
    await logout();
    toast.success("Signed out");
    router.push("/login");
  };

  // "Me" is lit when the page is one of its own (not one of the bar's).
  const barHrefs = new Set(bottom.map((item) => item.href));
  const meActive = !!current && !barHrefs.has(current);

  return (
    <div className="h-dvh overflow-hidden bg-background" data-member-shell="new">
      <a
        href="#member-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded focus:bg-card focus:px-3 focus:py-2"
      >
        Skip to the page
      </a>

      <aside
        aria-label="Member menu"
        className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex"
      >
        <Link href="/dashboard" className="flex items-center gap-3 border-b border-sidebar-border px-5 py-4">
          <span className="relative h-8 w-8 shrink-0">
            <Image src="/logo-mark.png" alt="" fill sizes="32px" className="object-contain dark:invert" />
          </span>
          <span className="truncate font-semibold">{churchName}</span>
        </Link>
        <nav aria-label="Member pages" className="flex-1 space-y-4 overflow-y-auto p-3">
          <ul className="space-y-0.5">
            {main.map((item) => (
              <li key={item.id}>
                <NewNavLink item={item} current={current} badges={NO_BADGES} onNavigate={navigate} />
              </li>
            ))}
          </ul>
          <NewNavSections sections={sections} current={current} badges={NO_BADGES} onNavigate={navigate} idPrefix="member-nav" />
        </nav>
        <div className="space-y-1 border-t border-sidebar-border p-3">
          <NewNavLink item={help} current={current} badges={NO_BADGES} onNavigate={navigate} />
          <AccountMenu
            name={user?.fullName}
            phone={user?.phoneNumber}
            onNavigate={navigate}
            onSignOut={() => void signOut()}
            showMemberView={false}
          />
        </div>
      </aside>

      <div className="flex h-full flex-col lg:pl-64">
        <header className="z-30 flex h-14 flex-shrink-0 items-center gap-2 border-b bg-card px-4 sm:px-6 lg:px-8">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-2 lg:hidden">
            <Image src="/logo-mark.png" width={24} height={24} alt="" className="object-contain dark:invert" />
            <span className="truncate text-sm font-semibold">{churchName}</span>
          </Link>
          <div className="ml-auto flex items-center gap-1">
            {/* US-D3: Help is one tap away on every screen, phone included. */}
            <HelpButton size="icon-mobile" />
            <span className="hidden text-sm text-muted-foreground lg:inline">{user?.fullName}</span>
          </div>
        </header>

        <main id="member-main" tabIndex={-1} className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 lg:p-8 lg:pb-8">
          {children}
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid grid-cols-5 items-end">
          {bottom.slice(0, 2).map((item) => (
            <BarLink key={item.id} item={item} active={current === item.href} onNavigate={navigate} />
          ))}
          {bottom[2] && <GiveButton item={bottom[2]} active={current === bottom[2].href} onNavigate={navigate} />}
          {bottom.slice(3).map((item) => (
            <BarLink key={item.id} item={item} active={current === item.href} onNavigate={navigate} />
          ))}
          <li>
            <button
              type="button"
              onClick={() => setMeOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={meOpen}
              className={`flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-xs ${
                meActive ? "font-semibold text-primary" : "text-muted-foreground"
              }`}
            >
              <CircleUserRound aria-hidden className="h-5 w-5" />
              Me
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={meOpen} onOpenChange={setMeOpen}>
        <DialogContent className="bottom-0 left-0 top-auto max-h-[85dvh] w-full max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-b-none bg-sidebar p-4 text-sidebar-foreground sm:max-w-none">
          <DialogTitle className="flex items-center gap-3">
            <span
              aria-hidden
              className="flex h-9 w-9 items-center justify-center rounded-full bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground"
            >
              {initialsOf(user?.fullName)}
            </span>
            Me
          </DialogTitle>
          <DialogDescription className="sr-only">Your pages, the church pages, help, the look and signing out.</DialogDescription>
          <NewNavSections sections={sections} current={current} badges={NO_BADGES} onNavigate={navigate} idPrefix="me-nav" />
          <div className="space-y-3 border-t border-sidebar-border pt-3">
            <NewNavLink item={help} current={current} badges={NO_BADGES} onNavigate={navigate} />
            <LookAndTheme />
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex h-9 w-full items-center gap-2.5 rounded-lg px-3 text-sm text-destructive hover:bg-sidebar-accent/40"
            >
              <LogOut aria-hidden className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BarLink({
  item,
  active,
  onNavigate,
}: {
  item: ResolvedNavItem;
  active: boolean;
  onNavigate: (href: string) => void;
}) {
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={item.href}
        onClick={(event) => {
          event.preventDefault();
          onNavigate(item.href);
        }}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${
          active ? "font-semibold text-primary" : "text-muted-foreground"
        }`}
      >
        <Icon aria-hidden className="h-5 w-5" />
        {item.name}
      </Link>
    </li>
  );
}

/** Give, raised in the middle of the bar (US-D1). */
function GiveButton({
  item,
  active,
  onNavigate,
}: {
  item: ResolvedNavItem;
  active: boolean;
  onNavigate: (href: string) => void;
}) {
  const Icon = item.icon;
  return (
    <li className="flex justify-center">
      <Link
        href={item.href}
        onClick={(event) => {
          event.preventDefault();
          onNavigate(item.href);
        }}
        aria-current={active ? "page" : undefined}
        className="-mt-5 flex flex-col items-center gap-0.5 text-xs font-semibold text-primary"
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg ring-4 ring-card">
          <Icon aria-hidden className="h-6 w-6" />
        </span>
        {item.name}
      </Link>
    </li>
  );
}

/** "Look and theme" in the Me sheet (US-D2, US-C7). */
function LookAndTheme() {
  const { look, canChoose, chooseLook } = useUiLook();
  const { theme, setTheme } = useTheme();
  return (
    <section aria-labelledby="me-look-theme" className="space-y-2 rounded-lg border border-sidebar-border p-3">
      <h2 id="me-look-theme" className="text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">
        Look and theme
      </h2>
      {canChoose && (
        <ChoiceRow
          legend="Look"
          name="me-look"
          value={look}
          options={[
            { value: "classic", label: "Classic" },
            { value: "new", label: "New" },
          ]}
          onChange={(value) => chooseLook(value as UiLook)}
        />
      )}
      {theme && (
        <ChoiceRow
          legend="Theme"
          name="me-theme"
          value={theme}
          options={[
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
            { value: "system", label: "Device" },
          ]}
          onChange={setTheme}
        />
      )}
    </section>
  );
}

function ChoiceRow({
  legend,
  name,
  value,
  options,
  onChange,
}: {
  legend: string;
  name: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      <legend className="sr-only">{legend}</legend>
      <span aria-hidden className="w-14 text-sidebar-foreground/70">
        {legend}
      </span>
      {options.map((option) => (
        <label key={option.value} className="flex items-center gap-1.5">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  );
}

// Re-exported for tests: the bottom bar's places, in order.
export const NEW_MEMBER_BAR_LABELS = [...NEW_MEMBER_NAV.bottom.map((p) => navEntry(p.id).label.new), "Me"];
