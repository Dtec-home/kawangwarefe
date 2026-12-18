"use client";

/**
 * "Go to a page…" (UI revamp S2, US-A3). Ctrl K / ⌘K or the sidebar button
 * opens it; typing filters every page this person may open, settings
 * included, from the navigation registry. Arrow keys move, Enter opens,
 * Escape closes. A listbox with `aria-activedescendant`, so screen readers
 * follow the highlighted result while focus stays in the box.
 */

import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import { Search } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { searchNav, type NavViewer } from "@/lib/navigation/registry";

/** Opens the palette on Ctrl K / ⌘K anywhere on the page. */
export function useCommandPaletteShortcut(setOpen: (update: (open: boolean) => boolean) => void) {
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);
}

export function CommandPalette({
  open,
  onOpenChange,
  viewer,
  onNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  viewer: NavViewer | null | undefined;
  onNavigate: (href: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[15%] translate-y-0 gap-0 p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Go to a page</DialogTitle>
        <DialogDescription className="sr-only">Type a few letters of a page name, then press Enter.</DialogDescription>
        {/* Remounted on each open so the box starts empty. */}
        {open && (
          <PaletteBody
            viewer={viewer}
            onPick={(href) => {
              onOpenChange(false);
              onNavigate(href);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PaletteBody({ viewer, onPick }: { viewer: NavViewer | null | undefined; onPick: (href: string) => void }) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const results = useMemo(() => searchNav(query, viewer), [query, viewer]);
  const current = Math.min(active, Math.max(results.length - 1, 0));

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => (results.length ? (Math.min(i, results.length - 1) + 1) % results.length : 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => (results.length ? (Math.min(i, results.length - 1) - 1 + results.length) % results.length : 0));
    } else if (event.key === "Enter" && results[current]) {
      event.preventDefault();
      onPick(results[current].href);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-2 border-b px-4">
        <Search aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          role="combobox"
          aria-label="Go to a page"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-activedescendant={results[current] ? `${listId}-${current}` : undefined}
          aria-autocomplete="list"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Go to a page…"
          className="h-12 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
        />
      </div>
      {query.trim() === "" ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">Type a page name, for example “mpesa” or “statement”.</p>
      ) : results.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground" role="status">
          No page matches “{query.trim()}”.
        </p>
      ) : (
        <ul id={listId} role="listbox" aria-label="Pages" className="max-h-80 overflow-y-auto p-2">
          {results.map((result, index) => {
            const Icon = result.icon;
            return (
              <li
                key={result.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === current}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onPick(result.href)}
                className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm ${
                  index === current ? "bg-accent text-accent-foreground" : ""
                }`}
              >
                <Icon aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="font-medium">{result.name}</span>
                <span className="ml-auto text-xs text-muted-foreground">{result.where}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
