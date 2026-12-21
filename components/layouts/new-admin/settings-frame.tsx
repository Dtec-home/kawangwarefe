"use client";

/**
 * The Settings frame (UI revamp S2, US-B4): every settings page in the new
 * look, old saved links included, draws inside it. "Back to the app", the
 * settings menu with a search box (US-B2), then the page. On a phone the menu
 * folds away; "All settings" leads back to the Settings page.
 */

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ArrowLeft, Search, Settings } from "lucide-react";

import {
  isCurrentItem,
  searchNav,
  settingsSections,
  type NavViewer,
} from "@/lib/navigation/registry";
import { currentNavHref } from "@/components/layouts/new-admin/new-nav-list";

export function SettingsSearch({
  viewer,
  onNavigate,
  id = "settings-search",
}: {
  viewer: NavViewer | null | undefined;
  onNavigate: (href: string) => void;
  id?: string;
}) {
  const [query, setQuery] = useState("");
  const results = query.trim()
    ? searchNav(query, viewer, { area: "settings", limit: 20 })
    : [];
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="sr-only">
        Search settings
      </label>
      <div className="relative">
        <Search
          aria-hidden
          className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search settings"
          className="h-9 w-full rounded-md border bg-background pl-8 pr-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>
      {query.trim() !== "" && (
        <ul aria-label="Matching settings" className="space-y-0.5">
          {results.length === 0 ? (
            <li
              role="status"
              className="px-2 py-1 text-sm text-muted-foreground"
            >
              No setting matches “{query.trim()}”.
            </li>
          ) : (
            results.map((result) => (
              <li key={result.id}>
                <Link
                  href={result.href}
                  onClick={(event) => {
                    event.preventDefault();
                    setQuery("");
                    onNavigate(result.href);
                  }}
                  className="flex flex-col rounded-md px-2 py-1.5 text-sm hover:bg-accent"
                >
                  <span className="font-medium">{result.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {result.where}
                  </span>
                </Link>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

export function SettingsFrame({
  pathname,
  viewer,
  onNavigate,
  children,
}: {
  pathname: string;
  viewer: NavViewer | null | undefined;
  onNavigate: (href: string) => void;
  children: ReactNode;
}) {
  const current = currentNavHref(pathname);
  // The Settings page already lists every section and has its own search box.
  const onHub = pathname === "/admin/settings";
  const go = (href: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    onNavigate(href);
  };

  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <nav aria-label="Settings" className="lg:w-60 lg:shrink-0">
        <div className="flex items-center justify-between gap-2 lg:block lg:space-y-3">
          <Link
            href="/admin"
            onClick={go("/admin")}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft aria-hidden className="h-4 w-4" />
            Back to the app
          </Link>
          <Link
            href="/admin/settings"
            onClick={go("/admin/settings")}
            aria-current={pathname === "/admin/settings" ? "page" : undefined}
            className="inline-flex items-center gap-1.5 text-sm font-semibold lg:flex lg:text-base"
          >
            <Settings aria-hidden className="h-4 w-4" />
            All settings
          </Link>
        </div>
        {!onHub && (
          <div className="hidden lg:mt-4 lg:block lg:space-y-4">
            <SettingsSearch
              viewer={viewer}
              onNavigate={onNavigate}
              id="settings-frame-search"
            />
            {settingsSections(viewer).map((section) => (
              <div key={section.label}>
                <p className="mb-1 px-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {section.label}
                </p>
                <ul className="space-y-0.5">
                  {section.items.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        onClick={go(item.href)}
                        aria-current={
                          isCurrentItem(item, current) ? "page" : undefined
                        }
                        className={`block rounded-md px-2 py-1.5 text-sm ${
                          isCurrentItem(item, current)
                            ? "bg-accent font-semibold text-accent-foreground"
                            : "hover:bg-accent/60"
                        }`}
                      >
                        {item.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </nav>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
