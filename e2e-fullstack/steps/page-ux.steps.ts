/**
 * UI revamp S5 (US-E1..E5): shared page behaviour, in both looks (D4).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";

import { Given, Then, When, expect, test } from "../support/fixtures";
import { openFromMenu } from "../support/menu";
import { dismissTours } from "../support/desk";

/** Pages the scan visits: the 20 most used (01_SPRINT_PLAN S5 exit). */
const MOST_USED = [
  "/admin", "/admin/contributions", "/admin/members", "/admin/reports", "/admin/expenses",
  "/admin/c2b-transactions", "/admin/receipts", "/admin/campaigns", "/admin/pledges", "/admin/transfers",
  "/admin/messaging", "/admin/categories", "/admin/collection-sessions", "/admin/settings",
  "/admin/department-reports", "/dashboard", "/contribute", "/profile", "/history", "/",
  // Pages S6 and S7 changed (UI revamp S8)
  "/admin/announcements", "/admin/settings/whatsapp", "/admin/category-admins", "/admin/settings/look",
  "/profile?tab=totals", "/profile/notifications",
];

/** What a member opens on a phone (UI revamp S7, scanned at phone size in S8). */
const MEMBER_PHONE_PAGES = ["/dashboard", "/contribute", "/history", "/profile", "/profile/notifications", "/"];

Given("the contributions list fails to load", async ({ page }) => {
  await page.route("**/graphql/", async (route) => {
    const body = route.request().postData() ?? "";
    if (body.includes("allContributions")) {
      await route.fulfill({ status: 502, contentType: "text/plain", body: "Bad Gateway" });
    } else {
      await route.fallback();
    }
  });
});

/** First-visit tours of the pages these scenarios open: they would cover the page. */
const TOURS = [
  "admin_categories_v1", "admin_expenses_v1", "admin_contributions_v1", "welcome_tour", "admin_dashboard_v1",
  "admin_messaging_v1", "admin_reports_v1", "admin_announcements_v1",
];

When("I open {string} from the menu", async ({ page, backend }, id: string) => {
  await dismissTours(backend, page, TOURS);
  await openFromMenu(page, id);
});

Then("I see {string} and a {string} button", async ({ page }, title: string, button: string) => {
  await expect(page.getByRole("alert").filter({ hasText: title })).toBeVisible();
  await expect(page.getByRole("button", { name: button })).toBeVisible();
});

Then("no technical error is shown", async ({ page }) => {
  await expect(page.getByText(/Bad Gateway|Response not successful|status code|Failed to fetch|Error loading/i)).toHaveCount(0);
});

When("the contributions list loads again and I press {string}", async ({ page }, button: string) => {
  await page.unroute("**/graphql/");
  await page.getByRole("button", { name: button }).click();
});

Then("the contributions list is shown", async ({ page }) => {
  await expect(page.getByRole("alert").filter({ hasText: "We couldn't load this page" })).toHaveCount(0);
});

/** The department's own card: the innermost card holding its name. */
const departmentCard = (page: import("@playwright/test").Page, name: string) =>
  page
    .locator('[data-slot="card"]')
    .filter({ has: page.getByText(name, { exact: true }) })
    .filter({ hasNot: page.locator('[data-slot="card"]') });

When("I choose {string} for the department {string}", async ({ page }, action: string, name: string) => {
  await departmentCard(page, name).getByRole("button", { name: action }).click();
});

Then("I am asked {string} with what will happen", async ({ page }, title: string) => {
  const question = page.getByRole("alertdialog");
  await expect(question.getByRole("heading", { name: title })).toBeVisible();
  await expect(question).toContainText("Its past giving is kept");
});

When("I press {string} in the question", async ({ page }, button: string) => {
  await page.getByRole("alertdialog").getByRole("button", { name: button }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

Then("the department {string} is still active", async ({ page }, name: string) => {
  await page.reload();
  await expect(departmentCard(page, name).getByRole("button", { name: "Deactivate" })).toBeVisible();
});

When("I request an expense without an amount", async ({ page }) => {
  await page.getByRole("link", { name: "Request Expense" }).first().click();
  await page.locator("#exp-fund").click();
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.locator("#exp-payee").fill("Kenya Power");
  await page.getByRole("button", { name: "Next", exact: true }).click();
});

Then("{string} is shown under the Amount field", async ({ page }, message: string) => {
  const amount = page.locator("#exp-amount");
  await expect(amount).toHaveAttribute("aria-invalid", "true");
  await expect(amount).toHaveAccessibleDescription(message);
  await expect(page.locator("#exp-amount-error")).toHaveText(message);
});

When("I open the Cash handover page", async ({ page }) => {
  await page.goto("/admin/collection-sessions");
  await expect(page.getByRole("heading", { level: 1, name: /collection sessions|cash handover/i })).toBeVisible();
});

Then("the page does not scroll sideways", async ({ page }) => {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

Then("an accessibility scan finds nothing serious on the most used pages", async ({ page }) => {
  await scanPages(page, MOST_USED);
});

Then("an accessibility scan finds nothing serious on the member pages", async ({ page }) => {
  await scanPages(page, MEMBER_PHONE_PAGES);
});

/** What an admin opens most on a phone. */
const ADMIN_PHONE_PAGES = ["/admin", "/admin/contributions", "/admin/members", "/admin/c2b-transactions", "/admin/settings"];

Then("an accessibility scan finds nothing serious on the admin pages", async ({ page }) => {
  await scanPages(page, ADMIN_PHONE_PAGES);
});

async function scanPages(page: Page, urls: string[]) {
  test.setTimeout(420_000); // each page loaded and scanned
  const axe = await readFile(path.resolve("node_modules/axe-core/axe.min.js"), "utf8");
  const found: string[] = [];
  for (const url of urls) {
    await page.goto(url);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await page.keyboard.press("Escape").catch(() => undefined);
    await page.addScriptTag({ content: axe });
    const problems = await page.evaluate(async () => {
      // @ts-expect-error axe is injected above
      const result = await window.axe.run(document, { resultTypes: ["violations"] });
      return (result.violations as { id: string; impact: string; nodes: { target: string[] }[] }[])
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
    });
    found.push(...problems.map((p) => `${url} ${p}`));
  }
  expect(found, found.join("\n")).toEqual([]);
}
