/**
 * Opening an admin page from the menu, in either look (ADR-0028, 02_CONTRACTS §5).
 *
 * Labels come from the navigation registry, never literals, so a scenario
 * reads the same in both looks:
 * - classic: the sidebar's button (or link, for entries marked `asLink`);
 * - new: the sidebar link for daily work, or for a setting the link on the
 *   Settings page (set-once pages live there, US-B1).
 * The look is the one drawn on the page (`<html data-ui-look>`), which is the
 * person's saved look.
 */

import { Page, expect } from "@playwright/test";

import { navEntry } from "../../lib/navigation/registry";

export async function openFromMenu(page: Page, id: string) {
  const entry = navEntry(id);
  await page.goto("/admin");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-ui-look", /classic|new/);
  const look = (await html.getAttribute("data-ui-look")) === "new" ? "new" : "classic";
  const aside = page.locator("aside");

  if (look === "classic") {
    const role = entry.asLink ? "link" : "button";
    await aside.getByRole(role, { name: entry.label.classic, exact: true }).click();
  } else if (entry.area === "settings") {
    await aside.getByRole("link", { name: "Settings", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    await page.locator("#admin-main").getByRole("link", { name: entry.label.new, exact: true }).click();
  } else {
    await aside.getByRole("link", { name: new RegExp(`^${entry.label.new}`) }).click();
  }
  await expect(page).toHaveURL(new RegExp(`${entry.href.replace(/\//g, "\\/")}$`));
}
