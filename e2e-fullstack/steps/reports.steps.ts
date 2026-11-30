/**
 * The simple contribution report and the Cash Statement, downloaded through the
 * real Reports page and compared (INVESTIGATIONS/2026-11-29).
 */

import { readFile } from "fs/promises";
import { Page } from "@playwright/test";
import { When, Then, expect } from "../support/fixtures";
import { cashStatementTotal, contributionReport } from "../support/report-xlsx";

/** Today in Nairobi as YYYY-MM-DD, the value a date input holds. */
const nairobiToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date());

async function download(page: Page, button: RegExp): Promise<Buffer> {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: button }).click()]);
  return readFile((await file.path())!);
}

When("the treasurer downloads the Cash Statement for today as Excel", async ({ page, world }) => {
  await page.goto("/admin/reports?mode=exports");
  await page.locator("#cash-statement-date").fill(nairobiToday());
  await page.getByRole("group", { name: "Format" }).getByRole("button", { name: "Excel" }).click();
  const file = await download(page, /Generate Cash Statement/);
  world.values.cashStatementTotal = String(cashStatementTotal(file));
});

When(
  "the treasurer downloads a custom contribution report from today to today as Excel",
  async ({ page, world }) => {
    await page.goto("/admin/reports?mode=exports");
    await page.locator("#reportType").click();
    await page.getByRole("option", { name: "Custom Date Range" }).click();
    await page.locator("#dateFrom").fill(nairobiToday());
    await page.locator("#dateTo").fill(nairobiToday());
    const request = page.waitForRequest(
      (r) => r.url().includes("/graphql") && (r.postData() ?? "").includes("generateContributionReport"),
    );
    const file = await download(page, /Generate & Download Report/);
    // The browser sends the picked calendar days, not UTC instants.
    const { variables } = (await request).postDataJSON();
    expect(variables).toMatchObject({ reportType: "custom", dateFrom: nairobiToday(), dateTo: nairobiToday() });
    const report = contributionReport(file);
    world.values.reportTotal = report.totalAmount;
    world.values.reportRowDates = JSON.stringify(report.rowDates);
  },
);

Then("the Cash Statement totals {int}", async ({ world }, amount: number) => {
  expect(Number(world.values.cashStatementTotal)).toBe(amount);
});

Then("the contribution report total shows {string}", async ({ world }, total: string) => {
  expect(world.values.reportTotal).toBe(total);
});

Then("the contribution report lists {int} gifts dated today in Nairobi time", async ({ world }, count: number) => {
  const dates: string[] = JSON.parse(world.values.reportRowDates);
  expect(dates).toHaveLength(count);
  for (const stamp of dates) expect(stamp.slice(0, 10)).toBe(nairobiToday());
});
