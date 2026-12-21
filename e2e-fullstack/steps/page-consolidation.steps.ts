/**
 * UI revamp S6: page consolidation in the new look (US-E7, US-B5, US-B6).
 */
import { Given, Then, When, expect } from "../support/fixtures";
import { campaignThroughApi } from "../support/campaigns";
import { dismissTours } from "../support/desk";

const TOURS = ["admin_messaging_v1", "admin_reports_v1", "admin_categories_v1", "admin_dashboard_v1", "welcome_tour"];

Then("the {string} tabs are {string}", async ({ page }, page_: string, names: string) => {
  const tabs = page.getByRole("navigation", { name: `${page_} pages` });
  await expect(tabs.getByRole("link")).toHaveText(names.split(", "));
});

When("I choose the {string} tab", async ({ page }, name: string) => {
  await page.locator("#admin-main nav").getByRole("link", { name, exact: true }).click();
});

Then("I am on {string} with the {string} tab current", async ({ page }, href: string, name: string) => {
  await expect(page).toHaveURL(new RegExp(`${href.replace(/\//g, "\\/")}$`));
  await expect(page.locator("#admin-main nav").getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
});

When("I choose the {string} page tab", async ({ page, backend }, name: string) => {
  await dismissTours(backend, page, TOURS);
  await page.getByRole("tab", { name, exact: true }).click();
});

Then("the address ends with {string}", async ({ page }, end: string) => {
  await expect(page).toHaveURL(new RegExp(`${end.replace(/[?]/g, "\\?")}$`));
});

Then("the {string} page tab is selected", async ({ page }, name: string) => {
  await expect(page.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true");
});

When("I press the {string} button", async ({ page, backend }, name: string) => {
  await dismissTours(backend, page, TOURS);
  await page.getByRole("button", { name, exact: true }).click();
});

Then("a {string} panel opens", async ({ page }, title: string) => {
  await expect(page.getByRole("dialog", { name: title })).toBeVisible();
});

Then("{string} shows only after I open {string}", async ({ page }, label: string, summary: string) => {
  const panel = page.getByRole("dialog");
  const field = panel.locator("label").filter({ hasText: new RegExp(`^${label}`) });
  await expect(field).toBeHidden();
  await panel.getByText(new RegExp(`^${summary}`)).click();
  await expect(field).toBeVisible();
});

Given("an approved campaign {string} with the code {string}", async ({ backend, world }, title: string, code: string) => {
  const campaign = await campaignThroughApi(backend, world, { title, code, stage: "approved" });
  world.values[`campaign:${title}`] = campaign.id;
});

When("I open the campaign {string}", async ({ page, world }, title: string) => {
  await page.goto(`/admin/campaigns/${world.values[`campaign:${title}`]}`);
});

Then("the page heading is {string} with a way back to all campaigns", async ({ page }, title: string) => {
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  await expect(page.getByRole("link", { name: "All campaigns" })).toHaveAttribute("href", "/admin/campaigns");
});

Then("the campaign tabs are grouped as {string}", async ({ page }, groups: string) => {
  const list = page.getByRole("tablist");
  for (const label of groups.split(", ")) await expect(list.getByText(label, { exact: true })).toBeVisible();
  await expect(list.getByRole("tab")).toHaveCount(8);
});
