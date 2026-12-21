"use client";

/**
 * The new look's grouped links (UI revamp S2): used by the sidebar and by the
 * phone's More sheet, so both list the same groups (US-A7). Real links, so a
 * page can open in a new tab, with `aria-current="page"` on the current one.
 */

import Link from "next/link";
import type { MouseEvent } from "react";

import type { NavSection, ResolvedNavItem } from "@/lib/navigation/registry";
import { ALL_NAV_ENTRIES, isCurrentItem } from "@/lib/navigation/registry";
import { badgeText, type NavBadgeCounts } from "@/lib/navigation/use-nav-badges";

const ADMIN_HREFS = Array.from(new Set(ALL_NAV_ENTRIES.filter((e) => e.shell === "admin").map((e) => e.href)));

/** The menu href the current page belongs to: the longest one it is under. `/admin` only on itself. */
export function currentNavHref(pathname: string): string | undefined {
  return ADMIN_HREFS.filter((href) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`),
  ).sort((a, b) => b.length - a.length)[0];
}

export function NavBadgePill({ item, badges }: { item: ResolvedNavItem; badges: NavBadgeCounts }) {
  const count = item.badge ? badges[item.badge] : 0;
  if (!item.badge || count <= 0) return null;
  return (
    <span className="ml-auto rounded-full bg-destructive px-1.5 py-0.5 text-xs font-semibold leading-none text-white">
      <span aria-hidden>{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{badgeText(item.badge, count)}</span>
    </span>
  );
}

export function NewNavLink({
  item,
  current,
  badges,
  onNavigate,
}: {
  item: ResolvedNavItem;
  current?: string;
  badges: NavBadgeCounts;
  onNavigate: (href: string) => void;
}) {
  const Icon = item.icon;
  const active = isCurrentItem(item, current);
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    // New tab / new window clicks are left to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(item.href);
  };
  return (
    <Link
      href={item.href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`relative flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-sidebar-ring ${
        active
          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
          : "text-sidebar-foreground/80 hover:bg-sidebar-accent/40 hover:text-sidebar-foreground"
      }`}
    >
      {active && <span aria-hidden className="absolute bottom-1.5 left-0 top-1.5 w-0.5 rounded-r-full bg-sidebar-primary" />}
      <Icon aria-hidden className={`h-4 w-4 shrink-0 ${active ? "" : "text-sidebar-foreground/50"}`} />
      <span className="truncate">{item.name}</span>
      <NavBadgePill item={item} badges={badges} />
    </Link>
  );
}

export function NewNavSections({
  sections,
  current,
  badges,
  onNavigate,
  idPrefix = "nav-group",
}: {
  sections: NavSection[];
  current?: string;
  badges: NavBadgeCounts;
  onNavigate: (href: string) => void;
  /** Distinct per menu, when two menus with the same groups are on the page. */
  idPrefix?: string;
}) {
  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <section key={section.label} aria-labelledby={`${idPrefix}-${section.label}`} className="space-y-0.5">
          <h2
            id={`${idPrefix}-${section.label}`}
            className="mb-1 select-none px-3 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/65"
          >
            {section.label}
          </h2>
          <ul className="space-y-0.5">
            {section.items.map((item) => (
              <li key={item.id}>
                <NewNavLink item={item} current={current} badges={badges} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
