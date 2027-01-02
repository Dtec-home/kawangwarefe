/**
 * Department report Inventory section and Elder in charge signature, full stack
 * (REPORTS_STATEMENT_WHATSAPP S1, US-1.1–US-1.3).
 */

import { readFileSync } from "node:fs";
import { Page } from "@playwright/test";
import { Then, When, expect } from "../support/fixtures";
import { goToSection } from "../support/department-reports";
import { docxLines, docxTableRows } from "../support/docx-text";

async function downloadWord(page: Page): Promise<Buffer> {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download Word" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/Department-Report-.*\.docx$/);
  return readFileSync(await download.path());
}

When(
  "I add the inventory item {string}, quantity {string}, condition {string}, note {string}",
  async ({ page }, item: string, quantity: string, condition: string, note: string) => {
    await goToSection(page, /Inventory/);
    await page.getByRole("button", { name: "Add item" }).click();
    await page.getByLabel(/^Inventory item \d+ Item$/).last().fill(item);
    await page.getByLabel(/^Inventory item \d+ Quantity$/).last().fill(quantity);
    await page.getByLabel(/^Inventory item \d+ Condition$/).last().selectOption({ label: condition });
    await page.getByLabel(/^Inventory item \d+ Note$/).last().fill(note);
  },
);

When("I reload the report", async ({ page }) => {
  await page.reload();
  await expect(page.getByTestId("dept-report-stepper")).toBeVisible();
});

Then(
  "the inventory lists {string} with quantity {string} and condition {string}",
  async ({ page }, item: string, quantity: string, condition: string) => {
    await goToSection(page, /Inventory/);
    await expect(page.getByLabel("Inventory item 1 Item")).toHaveValue(item);
    await expect(page.getByLabel("Inventory item 1 Quantity")).toHaveValue(quantity);
    await expect(page.getByLabel("Inventory item 1 Condition")).toHaveValue(condition);
  },
);

Then(
  "the preview's inventory shows {string}, {string}, {string}",
  async ({ page }, item: string, quantity: string, condition: string) => {
    const table = page.getByTestId("dept-report-preview-inventory");
    const row = table.getByRole("row").filter({ hasText: item });
    await expect(row.getByRole("cell")).toHaveText([item, quantity, condition, /.*/]);
  },
);

Then(
  "the downloaded Word report has the inventory row {string}, {string}, {string}, {string}",
  async ({ page }, item: string, quantity: string, condition: string, note: string) => {
    const rows = docxTableRows(await downloadWord(page));
    expect(rows).toContainEqual(["Item", "Quantity", "Condition", "Note"]);
    expect(rows).toContainEqual([item, quantity, condition, note]);
  },
);

Then(
  "the downloaded Word report is signed by {string} and {string}, not {string}",
  async ({ page }, leader: string, elder: string, absent: string) => {
    const lines = docxLines(await downloadWord(page));
    const headings = lines.filter((l) => /^\d+\. /.test(l));
    expect(headings.slice(-3)).toEqual(["7. Financial Statement", "8. Inventory", "9. Conclusion"]);
    expect(lines).toContain(leader);
    expect(lines).toContain(elder);
    expect(lines.join("\n")).not.toContain(absent);
  },
);

// ── The department's own money (inside the Financial Statement step) ─────

When("I add other money {string} of {string} for {string}", async ({ page }, way: string, amount: string, what: string) => {
  await goToSection(page, /Financial Statement/);
  await page.getByRole("button", { name: "Add other money" }).click();
  await page.getByLabel(/^Other money \d+ In or out$/).last().selectOption(way);
  await page.getByLabel(/^Other money \d+ Description$/).last().fill(what);
  await page.getByLabel(/^Other money \d+ Amount/).last().fill(amount);
  await expect(page.getByText(/Not saved yet/)).toHaveCount(0);
});

Then("the other money total says {string} is left", async ({ page }, amount: string) => {
  await expect(page.getByTestId("own-money-total")).toContainText(`${amount}`);
});

Then("the downloaded Word report lists the other money {string} and {string}", async ({ page }, a: string, b: string) => {
  await page.goForward();
  await expect(page.getByTestId("report-own-money")).toContainText(a);
  const rows = docxTableRows(await downloadWord(page));
  expect(rows.map((r) => r[1])).toEqual(expect.arrayContaining([a, b]));
  expect(rows).toContainEqual(["", "Total", "5,000.00", "1,500.50", "Left: 3,499.50"]);
  await page.goBack();
});
