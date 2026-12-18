/**
 * UI revamp S2: the new admin menu, Settings and "Go to a page" (full stack).
 */

import type { Page } from "@playwright/test";

import { Given, Then, When, expect } from "../support/fixtures";
import { dismissTours } from "../support/desk";
import { setLook } from "../support/look";

const ADMIN_TOURS = [
  "admin_dashboard_v2",
  "admin_c2b_transactions_v1",
  "admin_contributions_v1",
  "admin_members_v1",
  "admin_reports_v1",
];

const list = (text: string) => text.split(",").map((s) => s.trim());
const sidebar = (page: Page) => page.getByRole("complementary", { name: "Admin menu" });

Given("I use a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
});

Given("I use the new look", async ({ page, backend }) => {
  await setLook(page, "new");
  await dismissTours(backend, page, ADMIN_TOURS);
});

Given("{int} Pay Bill payments arrive that match no member account", async ({ backend, world }, count: number) => {
  for (let i = 0; i < count; i++) {
    await backend.paybill(world.seed!.people.member2.phone, String(100 + i), `NOSUCH${i}`, "JOHN");
  }
});

When("I open the admin area", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.locator('[data-admin-shell="new"]')).toBeVisible();
});

When("I open the department reports", async ({ page }) => {
  await page.goto("/admin/department-reports");
  await expect(page.locator('[data-admin-shell="new"]')).toBeVisible();
});

When("I open {string} from a saved link", async ({ page }, path: string) => {
  await page.goto(path);
});

Then("the sidebar groups are {string}", async ({ page }, groups: string) => {
  const nav = sidebar(page).getByRole("navigation", { name: "Admin pages" });
  await expect(nav.getByRole("heading", { level: 2 })).toHaveText(list(groups));
});

Then("the sidebar has no link to {string}", async ({ page }, names: string) => {
  await expect(sidebar(page).getByRole("link", { name: "Help" })).toBeVisible();
  for (const name of list(names)) {
    await expect(sidebar(page).getByRole("link", { name, exact: true })).toHaveCount(0);
  }
});

Then("the sidebar has a link to {string}", async ({ page }, name: string) => {
  await expect(sidebar(page).getByRole("link", { name, exact: true })).toBeVisible();
});

Then("{string} is the first action in the sidebar", async ({ page }, name: string) => {
  // The church name (a link Home) comes first; the first action after it.
  await expect(sidebar(page).getByRole("link").nth(1)).toHaveAccessibleName(name);
});

When("I open {string} from the sidebar", async ({ page }, name: string) => {
  await sidebar(page).getByRole("link", { name, exact: true }).click();
});

Then("I see the settings sections {string}", async ({ page }, sections: string) => {
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page.locator("#admin-main").getByRole("heading", { level: 2 })).toHaveText(list(sections));
});

When("I search settings for {string}", async ({ page }, word: string) => {
  await page.locator("#settings-hub-search").fill(word);
});

When("I open the setting {string}", async ({ page }, name: string) => {
  await page.getByRole("list", { name: "Matching settings" }).getByRole("link", { name: new RegExp(name) }).first().click();
});

Then("I see the cash statement layout inside the Settings frame", async ({ page }) => {
  await expect(page).toHaveURL(/\/admin\/statement-settings/);
  const frame = page.getByRole("navigation", { name: "Settings" });
  await expect(frame.getByRole("link", { name: "Back to the app" })).toBeVisible();
  await expect(frame.getByRole("link", { name: "Cash statement layout" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { name: "Cash statement settings" })).toBeVisible();
});

When("I press {string} and type {string}", async ({ page }, keys: string, text: string) => {
  await page.keyboard.press(keys);
  await page.getByRole("combobox", { name: "Go to a page" }).pressSequentially(text);
});

Then("the first result is {string}", async ({ page }, name: string) => {
  await expect(page.getByRole("option").first()).toContainText(name);
});

When("I press {string}", async ({ page }, key: string) => {
  await page.keyboard.press(key);
});

Then("I am on {string}", async ({ page }, path: string) => {
  await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, "\\/")}$`));
});

Then("{string} shows the badge {string}", async ({ page }, name: string, count: string) => {
  const link = sidebar(page).getByRole("link", { name: new RegExp(name) });
  await expect(link).toContainText(count, { timeout: 30_000 });
});

Then("Home shows the card {string}", async ({ page }, text: string) => {
  await expect(page.getByRole("region", { name: "Needs attention" }).getByRole("link", { name: new RegExp(text) })).toBeVisible();
});

Then("the phone bar shows {string}", async ({ page }, names: string) => {
  const bar = page.getByRole("navigation", { name: "Main" });
  await expect(bar.getByRole("listitem")).toHaveCount(list(names).length);
  for (const name of list(names)) {
    await expect(bar.getByRole(name === "More" ? "button" : "link", { name: new RegExp(`^${name}`) })).toBeVisible();
  }
});

When("I open {string} on the phone bar", async ({ page }, name: string) => {
  await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name }).click();
});

Then("the sheet lists the groups {string}", async ({ page }, groups: string) => {
  const sheet = page.getByRole("dialog", { name: "More" });
  await expect(sheet.locator("section h2")).toHaveText(list(groups));
});
