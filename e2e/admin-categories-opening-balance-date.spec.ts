/**
 * MP-11 F.11 — the opening-balance date on Departments > Fund Settings keeps
 * the date the treasurer chose, save after save.
 *
 * Mocked GraphQL that behaves like the backend: a plain date ("2026-01-15")
 * is stored as Nairobi midnight and read back as a UTC datetime
 * ("2026-01-14T21:00:00+00:00"). The browser runs in Africa/Nairobi (UTC+3).
 */

import { test, expect, type Page, type Route } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe.configure({ timeout: 90_000 });
test.use({ timezoneId: "Africa/Nairobi" });

/** What Django returns for a naive date saved with TIME_ZONE=Africa/Nairobi. */
const storedAsNairobiMidnight = (date: string) =>
  new Date(`${date}T00:00:00+03:00`).toISOString().replace(".000Z", "+00:00");

async function fakeCategories(page: Page) {
  await injectSession(page, { role: "staff" });
  const fund = {
    __typename: "ContributionCategoryType",
    id: "1",
    name: "Building Fund",
    code: "BLDG",
    description: "",
    isActive: true,
    routingMode: "none",
    fallbackIfNoGroup: "top_level",
    audience: "both",
    hasAutoSplit: false,
    tracksMemberIdentifier: false,
    identifierLabel: "",
    identifierFormat: "",
    allowedGroups: [],
    isTrustFund: false,
    statementOrder: 10,
    showInGiving: true,
    expenseTrackingEnabled: true,
    openingBalance: "5000.00",
    openingBalanceDate: storedAsNairobiMidnight("2026-01-15"),
    netBalance: "5000.00",
    totalExpenses: "0",
  };
  const saved: Array<string | null> = [];

  const reply = (route: Route, data: unknown) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });

  await page.route(/\/graphql\/?$/, async (route, request) => {
    let query = "";
    let variables: Record<string, unknown> = {};
    try {
      const body = request.postDataJSON();
      query = body?.query ?? "";
      variables = body?.variables ?? {};
    } catch {
      return route.fallback();
    }
    if (query.includes("isTutorialCompleted")) return reply(route, { isTutorialCompleted: true });
    if (query.includes("updateFundExpenseSettings")) {
      const date = (variables.openingBalanceDate as string | null) ?? null;
      saved.push(date);
      if (date) fund.openingBalanceDate = storedAsNairobiMidnight(date);
      return reply(route, { updateFundExpenseSettings: { success: true, message: "Fund settings saved" } });
    }
    if (query.includes("contributionCategories")) return reply(route, { contributionCategories: [fund] });
    if (query.includes("groupsList")) return reply(route, { groupsList: [] });
    return route.fallback();
  });

  return { saved };
}

test("saving fund settings twice keeps the opening-balance date (F.11)", async ({ page }) => {
  const { saved } = await fakeCategories(page);
  for (let save = 0; save < 2; save++) {
    // A fresh load each time, so the dialog reads the date the server sent back.
    await page.goto("/admin/categories");
    await expect(page.getByText("Building Fund").first()).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: /Fund Settings/i }).first().click();
    const date = page.getByLabel("Opening Balance Date");
    await expect(date).toHaveValue("2026-01-15");
    await page.getByRole("button", { name: "Save Settings" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  }

  expect(saved).toEqual(["2026-01-15", "2026-01-15"]);
});
