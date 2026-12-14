/**
 * The two looks of the app (ADR-0028): the same pages and URLs inside a
 * different frame (navigation, Settings, account menu).
 */

export type UiLook = "classic" | "new";

export const UI_LOOKS: readonly UiLook[] = ["classic", "new"];

/** The look for anyone the server has not told us about yet (D3: classic first). */
export const DEFAULT_UI_LOOK: UiLook = "classic";

export function isUiLook(value: unknown): value is UiLook {
  return value === "classic" || value === "new";
}

/** GraphQL enum value (CLASSIC / NEW) to our look, or null. */
export function lookFromEnum(value: string | null | undefined): UiLook | null {
  if (!value) return null;
  const lower = value.toLowerCase();
  return isUiLook(lower) ? lower : null;
}

export function lookToEnum(look: UiLook): "CLASSIC" | "NEW" {
  return look === "new" ? "NEW" : "CLASSIC";
}
