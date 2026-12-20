/**
 * UI revamp S4: the new member look on a phone (full stack). Runs in the
 * "chromium-new" project only (@new-look).
 */

import type { Page } from "@playwright/test";

import { Given, Then, When, expect } from "../support/fixtures";
import { dismissTours } from "../support/desk";
import { setLook } from "../support/look";

const MEMBER_TOURS = ["welcome_tour", "onboarding_carousel_v1", "profile_v1"];
const bar = (page: Page) => page.getByRole("navigation", { name: "Main" });
const list = (text: string) => text.split(",").map((part) => part.trim());

Given("I use the new look as a member on a phone", async ({ page, backend }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await setLook(page, "new");
  await dismissTours(backend, page, MEMBER_TOURS);
  await page.evaluate(() => window.localStorage.setItem("cfms_onboarding_complete", "true"));
});

When("I open {string} on the phone", async ({ page }, path: string) => {
  await page.goto(path);
  await expect(page.locator("html")).toHaveAttribute("data-ui-look", "new");
});

Then("the bottom bar shows {string}", async ({ page }, names: string) => {
  await expect(bar(page).getByRole("listitem")).toHaveText(list(names));
});

Then("the header has a {string} button", async ({ page }, name: string) => {
  await expect(page.getByRole("banner").getByRole("button", { name })).toBeVisible();
});

When("I open {string} on the bottom bar", async ({ page }, name: string) => {
  await bar(page).getByRole("button", { name }).click();
});

When("I tap {string} on the bottom bar", async ({ page }, name: string) => {
  await bar(page).getByRole("link", { name }).click();
});

Then("Me lists {string}", async ({ page }, names: string) => {
  const sheet = page.getByRole("dialog", { name: /Me/ });
  for (const name of list(names)) await expect(sheet.getByRole("link", { name, exact: true })).toBeVisible();
});

Then("Me has the look, the theme and {string}", async ({ page }, signOut: string) => {
  const sheet = page.getByRole("dialog", { name: /Me/ });
  await expect(sheet.getByRole("radio", { name: "Classic" })).toBeVisible();
  await expect(sheet.getByRole("radio", { name: "Dark" })).toBeVisible();
  await expect(sheet.getByRole("button", { name: signOut })).toBeVisible();
});

Then("I see my gift of {int} to {string}", async ({ page }, amount: number, department: string) => {
  await expect(page).toHaveURL(/\/history$/);
  await expect(page.getByRole("heading", { level: 1, name: "Giving history" })).toBeVisible();
  // The phone list shows each gift as a card: amount, status, department.
  await expect(page.getByText(`KES ${amount.toLocaleString()}`, { exact: true }).first()).toBeVisible();
  await expect(page.getByText(department, { exact: true }).first()).toBeVisible();
});

Then("the page is drawn in the member frame", async ({ page }) => {
  await expect(page.locator('[data-member-shell="new"]')).toBeVisible();
  await expect(page.getByRole("link", { name: "Member Login" })).toHaveCount(0);
});
