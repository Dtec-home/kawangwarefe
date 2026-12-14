/**
 * The `ui_look` cookie remembers the last look the server confirmed, so the
 * first paint of a page already uses the right frame (02_CONTRACTS.md §2.4).
 * Not secret and not HttpOnly: the browser writes it after login and after a
 * change of look; the server layout only reads it.
 */

import { isUiLook, type UiLook } from "./types";

export const UI_LOOK_COOKIE = "ui_look";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function parseUiLookCookie(value: string | null | undefined): UiLook | null {
  return isUiLook(value) ? value : null;
}

/** Read the cookie in the browser (null on the server or when unset). */
export function readUiLookCookie(): UiLook | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.split("; ").find((part) => part.startsWith(`${UI_LOOK_COOKIE}=`));
  return parseUiLookCookie(match?.slice(UI_LOOK_COOKIE.length + 1));
}

export function writeUiLookCookie(look: UiLook): void {
  if (typeof document === "undefined") return;
  document.cookie = `${UI_LOOK_COOKIE}=${look}; path=/; max-age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
}

export function clearUiLookCookie(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${UI_LOOK_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}
