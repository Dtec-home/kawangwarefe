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

import { ALL_NAV_ENTRIES, navEntry, type NavEntry } from "../../lib/navigation/registry";

export async function openFromMenu(page: Page, id: string) {
  let entry = navEntry(id);
  await page.goto("/admin");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-ui-look", /classic|new/);
  const look = (await html.getAttribute("data-ui-look")) === "new" ? "new" : "classic";
  const aside = page.locator("aside");

  if (look === "classic") {
    const role = entry.asLink ? "link" : "button";
    await aside.getByRole(role, { name: entry.label.classic, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${escape(entry.href)}$`));
    return;
  }

  // A classic-only link whose page the new look keeps elsewhere (S6: WhatsApp posts → Settings).
  if (entry.classicOnly) {
    entry = ALL_NAV_ENTRIES.find((e) => e.newOnly && e.href === entry.href) ?? entry;
  }
  // S6: a tab of a page made of tabs is reached through that page, then its tab.
  const parent = entry.newParent ? navEntry(entry.newParent) : undefined;
  const target = parent ?? entry;
  await openNewLookItem(page, target, entry);
  if (parent) {
    const parentHrefs = ALL_NAV_ENTRIES.filter((e) => e.newParent === parent.id).map((e) => e.href);
    await expect(page).toHaveURL(new RegExp(`(${parentHrefs.map(escape).join("|")})$`));
    if (!new RegExp(`${escape(entry.href)}$`).test(page.url())) {
      await page
        .getByRole("navigation", { name: `${parent.label.new} pages` })
        .getByRole("link", { name: entry.label.new, exact: true })
        .click();
    }
  }
  if (entry.tabs) {
    // The page itself opens on its first tab.
    const hrefs = [entry.href, ...ALL_NAV_ENTRIES.filter((e) => e.newParent === entry.id).map((e) => e.href)];
    await expect(page).toHaveURL(new RegExp(`(${hrefs.map(escape).join("|")})$`));
  } else {
    await expect(page).toHaveURL(new RegExp(`${escape(entry.href)}$`));
  }
}

const escape = (href: string) => href.replace(/[/?.]/g, (c) => `\\${c}`);

/** Click the new look's menu item for `target`; with one tab left it carries the tab's own name (`tab`). */
async function openNewLookItem(page: Page, target: NavEntry, tab: NavEntry) {
  const aside = page.locator("aside");
  if (target.area === "settings") {
    await aside.getByRole("link", { name: "Settings", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
    const main = page.locator("#admin-main");
    await main
      .getByRole("link", { name: target.label.new, exact: true })
      .or(main.getByRole("link", { name: tab.label.new, exact: true }))
      .first()
      .click();
    return;
  }
  await aside
    .getByRole("link", { name: new RegExp(`^${target.label.new}`) })
    .or(aside.getByRole("link", { name: new RegExp(`^${tab.label.new}`) }))
    .first()
    .click();
}

/**
 * An item of the member menu, in either look: a sidebar button in classic, a
 * link in the new look's "Member menu" (UI revamp S4). Label from the registry.
 */
export async function memberMenuItem(page: Page, id: string) {
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-ui-look", /classic|new/);
  const entry = navEntry(id);
  if ((await html.getAttribute("data-ui-look")) === "new") {
    return page.getByRole("complementary", { name: "Member menu" }).getByRole("link", { name: entry.label.new, exact: true });
  }
  return page.getByRole("button", { name: entry.label.classic, exact: true });
}
