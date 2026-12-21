"use client";

/**
 * The new admin look (UI revamp S2, ADR-0028).
 *
 * Sidebar: Record giving first (US-A2), "Go to a page…" (US-A3), Home, then
 * the daily-work groups Giving, Money, Fundraising, Communicate (US-A1) with
 * badges (US-A4); a group with nothing for this person is hidden (US-A5).
 * At the bottom: Settings (only with a setting, US-B3), Help, and the
 * account menu (US-A6). Settings pages draw inside the Settings frame
 * (US-B4). On a phone: the bottom bar and its More sheet (US-A7).
 *
 * Every link comes from the navigation registry; URLs are the classic ones.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState, type ReactNode } from "react";
import { useQuery } from "@apollo/client/react";
import { FolderKey, LifeBuoy, Menu, Search, Settings, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { RoleBadge } from "@/components/ui/status-badge";
import { useAuth } from "@/lib/auth/auth-context";
import { GET_ME } from "@/lib/graphql/profile-mutations";
import { useUserRole } from "@/lib/hooks/use-user-role";
import {
  canSeeEntry,
  hasSettings,
  isSettingsPath,
  navEntry,
  newAdminSidebar,
  pageTabs,
  resolvePlacement,
  tabParentFor,
  type ResolvedNavItem,
} from "@/lib/navigation/registry";
import { roleBadgeFor } from "@/lib/navigation/role-badge";
import { useNavBadges } from "@/lib/navigation/use-nav-badges";
import { AccountMenu } from "@/components/layouts/new-admin/account-menu";
import { CommandPalette, useCommandPaletteShortcut } from "@/components/layouts/new-admin/command-palette";
import { NewAdminBottomNav } from "@/components/layouts/new-admin/new-admin-bottom-nav";
import { NewNavLink, NewNavSections, currentNavHref } from "@/components/layouts/new-admin/new-nav-list";
import { SettingsFrame } from "@/components/layouts/new-admin/settings-frame";

interface MeAvatarData {
  me: { id: string; avatarUrl: string | null } | null;
}

export function NewAdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "/admin";
  const { user, logout } = useAuth();
  const viewer = useUserRole();
  const { loading: roleLoading, isCategoryAdmin, isStaff, adminCategories } = viewer;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  useCommandPaletteShortcut(setPaletteOpen);

  const { data: meData } = useQuery<MeAvatarData>(GET_ME, { errorPolicy: "ignore", fetchPolicy: "cache-first" });
  const badges = useNavBadges({ enabled: !roleLoading && !!viewer.canAccessAdmin });

  const navigate = useCallback(
    (href: string) => {
      setDrawerOpen(false);
      router.push(href);
    },
    [router],
  );

  const signOut = async () => {
    await logout();
    toast.success("Logged out successfully");
    router.push("/login");
  };

  const current = currentNavHref(pathname);
  const groups = roleLoading ? [] : newAdminSidebar(viewer);
  const home = !roleLoading && canSeeEntry(navEntry("home"), viewer) ? resolvePlacement({ id: "home" }, "new") : null;
  const record = !roleLoading && canSeeEntry(navEntry("record"), viewer) ? resolvePlacement({ id: "record" }, "new") : null;
  const showSettings = !roleLoading && hasSettings(viewer);
  const inSettings = pathname === "/admin/settings" || isSettingsPath(pathname);
  const roleBadge = roleBadgeFor(viewer);
  // Pages shown as tabs of one page (Members: All · Duplicates · Merge history).
  const tabParent = tabParentFor(pathname);
  const tabs = !roleLoading && tabParent ? pageTabs(tabParent, viewer) : [];
  const tabsLabel = tabParent ? `${navEntry(tabParent).label.new} pages` : "";

  return (
    <div className="h-dvh overflow-hidden bg-background" data-admin-shell="new">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:shadow"
      >
        Skip to the page
      </a>

      {drawerOpen && <div aria-hidden className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setDrawerOpen(false)} />}

      <aside
        aria-label="Admin menu"
        className={`fixed left-0 top-0 z-50 h-full w-64 transform border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col">
          <div className="space-y-3 border-b border-sidebar-border px-4 py-4">
            <div className="flex items-center justify-between">
              <Link href="/admin" className="flex items-center gap-3" onClick={() => setDrawerOpen(false)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo-mark.png" alt="" className="h-8 w-8 object-contain dark:invert" />
                <span className="text-lg font-bold">Church Admin</span>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="text-sidebar-foreground hover:bg-sidebar-accent lg:hidden"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            {roleBadge && (
              <RoleBadge tone={roleBadge.tone} className="bg-sidebar-accent font-semibold text-sidebar-accent-foreground">
                {roleBadge.text}
              </RoleBadge>
            )}
            {record && (
              <Button asChild className="w-full justify-start">
                <Link
                  href={record.href}
                  aria-current={current === record.href ? "page" : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    navigate(record.href);
                  }}
                >
                  <record.icon className="mr-2 h-4 w-4" />
                  {record.name}
                </Link>
              </Button>
            )}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-keyshortcuts="Control+K Meta+K"
              className="flex h-9 w-full items-center gap-2 rounded-lg border border-sidebar-border px-3 text-sm text-sidebar-foreground/70 hover:bg-sidebar-accent/40"
            >
              <Search aria-hidden className="h-4 w-4" />
              Go to a page…
              <kbd className="ml-auto rounded border border-sidebar-border px-1.5 text-[10px] text-sidebar-foreground/60">Ctrl K</kbd>
            </button>
          </div>

          {isCategoryAdmin && !isStaff && adminCategories.length > 0 && (
            <div className="border-b border-sidebar-border bg-sidebar-accent/25 px-4 py-3">
              <p className="mb-2 flex items-center gap-2 text-xs font-medium text-sidebar-foreground/80">
                <FolderKey aria-hidden className="h-3 w-3" />
                Your departments
              </p>
              <div className="flex flex-wrap gap-1.5">
                {adminCategories.map((cat) => (
                  <span key={cat.id} className="rounded-full bg-sidebar-accent px-3 py-1 text-xs font-medium text-sidebar-accent-foreground">
                    {cat.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          <nav aria-label="Admin pages" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
            {roleLoading ? (
              <div className="space-y-1">
                {[...Array(6)].map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full rounded-lg bg-sidebar-accent/30" />
                ))}
              </div>
            ) : (
              <>
                {home && <NewNavLink item={home} current={current} badges={badges} onNavigate={navigate} />}
                <NewNavSections sections={groups} current={current} badges={badges} onNavigate={navigate} />
              </>
            )}
          </nav>

          <div className="space-y-1 border-t border-sidebar-border p-3">
            {showSettings && (
              <Link
                href="/admin/settings"
                aria-current={inSettings ? "page" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  navigate("/admin/settings");
                }}
                className={`flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm ${
                  inSettings ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/40"
                }`}
              >
                <Settings aria-hidden className="h-4 w-4" />
                Settings
              </Link>
            )}
            <Link
              href="/help"
              onClick={(event) => {
                event.preventDefault();
                navigate("/help");
              }}
              className="flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent/40"
            >
              <LifeBuoy aria-hidden className="h-4 w-4" />
              Help
            </Link>
            <AccountMenu
              name={user?.fullName}
              phone={user?.phoneNumber}
              avatarUrl={meData?.me?.avatarUrl ?? null}
              onNavigate={navigate}
              onSignOut={signOut}
            />
          </div>
        </div>
      </aside>

      <div className="flex h-full flex-col lg:pl-64">
        <header className="z-30 flex-shrink-0 border-b border-border bg-card lg:hidden">
          <div className="flex items-center justify-between px-2 py-2">
            <Button variant="ghost" size="icon-mobile" onClick={() => setDrawerOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
            <span className="flex items-center gap-2 text-sm font-semibold">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-mark.png" alt="" className="h-6 w-6 object-contain dark:invert" />
              Church Admin
            </span>
            <Button variant="ghost" size="icon-mobile" onClick={() => setPaletteOpen(true)} aria-label="Go to a page">
              <Search className="h-5 w-5" />
            </Button>
          </div>
        </header>

        <main id="admin-main" tabIndex={-1} className="flex-1 overflow-y-auto p-4 pb-24 outline-none sm:p-6 lg:p-8 lg:pb-8">
          {inSettings ? (
            <SettingsFrame pathname={pathname} viewer={roleLoading ? null : viewer} onNavigate={navigate}>
              <PageTabs tabs={tabs} label={tabsLabel} pathname={pathname} onNavigate={navigate} />
              {children}
            </SettingsFrame>
          ) : (
            <>
              <PageTabs tabs={tabs} label={tabsLabel} pathname={pathname} onNavigate={navigate} />
              {children}
            </>
          )}
        </main>
      </div>

      <NewAdminBottomNav pathname={pathname} viewer={roleLoading ? null : viewer} badges={badges} onNavigate={navigate} />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} viewer={roleLoading ? null : viewer} onNavigate={navigate} />
    </div>
  );
}

/** A page's tabs in the new look (S6): real links, so each keeps its own URL. */
function PageTabs({
  tabs,
  label,
  pathname,
  onNavigate,
}: {
  tabs: ResolvedNavItem[];
  label: string;
  pathname: string;
  onNavigate: (href: string) => void;
}) {
  if (tabs.length === 0) return null;
  return (
    <nav aria-label={label} className="mb-6 flex gap-1 overflow-x-auto border-b">
      {tabs.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={pathname === tab.href ? "page" : undefined}
          onClick={(event) => {
            event.preventDefault();
            onNavigate(tab.href);
          }}
          className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm ${
            pathname === tab.href
              ? "border-primary font-semibold text-foreground"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          {tab.name}
        </Link>
      ))}
    </nav>
  );
}
