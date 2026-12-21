"use client";

import { useSyncExternalStore } from "react";

/**
 * Whether a CSS media query matches, kept up to date.
 *
 * False on the server and wherever `matchMedia` is missing (jsdom), so the
 * first paint is the desktop layout and only one layout is ever in the DOM.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => (typeof window !== "undefined" && !!window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/** Phones: below Tailwind's `md` breakpoint. */
export const PHONE_QUERY = "(max-width: 767px)";
