/**
 * UI revamp S3: choosing the look (full stack). Runs in the "chromium" project
 * only (@look-switching): the scenarios set each person's look themselves.
 */

import type { Page } from "@playwright/test";

import { Given, Then, When, expect } from "../support/fixtures";
import { switchUserInBrowser } from "../support/campaigns";
import { dismissTours } from "../support/desk";

const TOURS = ["admin_dashboard_v2", "admin_expenses_v1"];
const banner = (page: Page) => page.getByRole("region", { name: "Try the new look" });

Given("the {word} chose the {word} look", async ({ backend, world }, role: string, look: string) => {
  const token = await backend.tokenFor(world.seed!.people[role].phone);
  const result = await backend.graphql(
    "mutation($l: UiLook!) { setUiLook(look: $l) { look } }",
    { l: look === "new" ? "NEW" : "CLASSIC" },
    token,
  );
  expect(result.errors).toBeUndefined();
});

When("I open {string}", async ({ page, backend }, path: string) => {
  await dismissTours(backend, page, TOURS);
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-ui-look", /classic|new/);
});

Then("I see the banner {string}", async ({ page }, name: string) => {
  await expect(page.getByRole("region", { name })).toBeVisible();
});

When("I choose {string} on the banner", async ({ page }, button: string) => {
  await page.evaluate(() => ((window as unknown as { __marked?: boolean }).__marked = true));
  await banner(page).getByRole("button", { name: button }).click();
});

Then("the banner is gone, also after a reload", async ({ page }) => {
  await expect(banner(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(banner(page)).toHaveCount(0);
});

Then("I am still on {string}", async ({ page }, path: string) => {
  await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, "\\/")}$`));
});

Then("I see the new menu without the page having reloaded", async ({ page }) => {
  await expect(page.locator('[data-admin-shell="new"]')).toBeVisible();
  // A mark left on the window before switching would be gone after a reload.
  expect(await page.evaluate(() => (window as unknown as { __marked?: boolean }).__marked)).toBe(true);
});

When("I choose {string} in my account menu", async ({ page }, look: string) => {
  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitemradio", { name: look }).click();
});

Then("I am asked {string}", async ({ page }, question: string) => {
  await expect(page.getByRole("dialog", { name: question })).toBeVisible();
});

When("I tick {string} and send", async ({ page }, reason: string) => {
  await page.getByRole("checkbox", { name: reason }).click();
  await page.getByRole("button", { name: "Send and switch" }).click();
});

Then("I see the classic look on {string}", async ({ page }, path: string) => {
  await expect(page.locator("html")).toHaveAttribute("data-ui-look", "classic");
  await expect(page.locator('[data-admin-shell="new"]')).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, "\\/")}$`));
});

When("I open the look for everyone", async ({ page }) => {
  await page.goto("/admin/settings/look");
  await expect(page.getByRole("heading", { level: 1, name: "Look for everyone" })).toBeVisible();
});

Then("the reason {string} is counted {int}", async ({ page }, reason: string, count: number) => {
  await expect(page.getByRole("listitem").filter({ hasText: reason })).toContainText(String(count));
});

When("I make {string} the default look", async ({ page }, look: string) => {
  // The choice is asked about first, so the radio only changes after "yes".
  await page.getByRole("radio", { name: look, exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: `Use the ${look.toLowerCase()} look` }).click();
  await expect(page.getByRole("radio", { name: look, exact: true })).toBeChecked();
});

When("I turn off {string}", async ({ page }, name: string) => {
  await page.getByRole("switch", { name }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Stop choosing" }).click();
  await expect(page.getByRole("switch", { name })).not.toBeChecked();
});

When("the {word} signs in next", async ({ page, backend, world }, role: string) => {
  await switchUserInBrowser(page, backend, world, role);
  await dismissTours(backend, page, TOURS);
});

Then("there is no way to switch the look", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Use the new look" })).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
});

Then("the member is refused when changing the look for everyone", async ({ backend, world }) => {
  const token = await backend.tokenFor(world.seed!.people.member.phone);
  const result = await backend.graphql(
    "mutation { updateUiRollout(input: { defaultLook: NEW }) { defaultLook } }",
    {},
    token,
  );
  expect(result.errors?.[0]?.message).toMatch(/admin/i);
});
