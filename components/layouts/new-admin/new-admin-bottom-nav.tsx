"use client";

/**
 * The new admin phone bar (UI revamp S2, US-A7): Home, Record, M-Pesa inbox,
 * Members, then More. More opens a bottom sheet with the same groups as the
 * sidebar, Settings and Help (a dialog: focus stays inside, Escape closes).
 * A place this person may not open is left out of the bar.
 */

import Link from "next/link";
import { useState } from "react";
import { LifeBuoy, MoreHorizontal, Settings } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { NEW_ADMIN_BOTTOM, hasSettings, isCurrentItem, newAdminSidebar, visiblePlacements, type NavViewer } from "@/lib/navigation/registry";
import { NewNavSections, currentNavHref } from "@/components/layouts/new-admin/new-nav-list";
import type { NavBadgeCounts } from "@/lib/navigation/use-nav-badges";
import { badgeText } from "@/lib/navigation/use-nav-badges";

export function NewAdminBottomNav({
  pathname,
  viewer,
  badges,
  onNavigate,
}: {
  pathname: string;
  viewer: NavViewer | null | undefined;
  badges: NavBadgeCounts;
  onNavigate: (href: string) => void;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const current = currentNavHref(pathname);
  const primary = visiblePlacements(NEW_ADMIN_BOTTOM, viewer, "new");
  const primaryHrefs = new Set(primary.map((item) => item.href));
  const moreActive = !!current && !primaryHrefs.has(current);
  const go = (href: string) => {
    setMoreOpen(false);
    onNavigate(href);
  };

  return (
    <>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${primary.length + 1}, minmax(0, 1fr))` }}>
          {primary.map((item) => {
            const Icon = item.icon;
            const active = isCurrentItem(item, current);
            const count = item.badge ? badges[item.badge] : 0;
            return (
              <li key={item.id}>
                <Link
                  href={item.href}
                  onClick={(event) => {
                    event.preventDefault();
                    go(item.href);
                  }}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${
                    active ? "font-semibold text-primary" : "text-muted-foreground"
                  }`}
                >
                  <Icon aria-hidden className="h-5 w-5" />
                  {item.name}
                  {item.badge && count > 0 && (
                    <span className="absolute right-[22%] top-1.5 rounded-full bg-destructive px-1 text-[10px] font-semibold leading-4 text-white">
                      <span aria-hidden>{count > 99 ? "99+" : count}</span>
                      <span className="sr-only">{badgeText(item.badge, count)}</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={`flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-xs ${
                moreActive ? "font-semibold text-primary" : "text-muted-foreground"
              }`}
            >
              <MoreHorizontal aria-hidden className="h-5 w-5" />
              More
            </button>
          </li>
        </ul>
      </nav>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="bottom-0 left-0 top-auto max-h-[85dvh] w-full max-w-none translate-x-0 translate-y-0 rounded-b-none bg-sidebar p-4 text-sidebar-foreground sm:max-w-none">
          <DialogTitle>More</DialogTitle>
          <DialogDescription className="sr-only">Every page in the admin area you may open.</DialogDescription>
          <NewNavSections sections={newAdminSidebar(viewer)} current={current} badges={badges} onNavigate={go} />
          <div className="space-y-0.5 border-t border-sidebar-border pt-3">
            {hasSettings(viewer) && (
              <Link
                href="/admin/settings"
                onClick={(event) => {
                  event.preventDefault();
                  go("/admin/settings");
                }}
                className="flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm hover:bg-sidebar-accent/40"
              >
                <Settings aria-hidden className="h-4 w-4" />
                Settings
              </Link>
            )}
            <Link
              href="/help"
              onClick={(event) => {
                event.preventDefault();
                go("/help");
              }}
              className="flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm hover:bg-sidebar-accent/40"
            >
              <LifeBuoy aria-hidden className="h-4 w-4" />
              Help
            </Link>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
