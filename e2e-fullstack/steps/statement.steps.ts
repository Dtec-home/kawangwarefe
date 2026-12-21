/**
 * Cash statement settings, LCB summary and weekly totals (REPORTS_STATEMENT_WHATSAPP S2–S4).
 * The downloaded Excel file is read with support/xlsx.ts.
 */

import { readFileSync } from "node:fs";
import { Page } from "@playwright/test";
import { Given, Then, When, expect } from "../support/fixtures";
import { addPurpose, markTrustFund, nairobiDate } from "../support/statement";
import { Workbook, columnA, readXlsx, rowValues } from "../support/xlsx";

type StatementWorld = { workbook?: Workbook; localOrder?: string[] };

Given(
  "{string} is a trust fund and {string} has the purpose {string}",
  async ({ backend, world }, trust: string, department: string, purpose: string) => {
    await markTrustFund(backend, world, trust);
    await addPurpose(backend, world, department, purpose);
  },
);

Given("the member gives by Pay Bill:", async ({ backend, world }, table) => {
  const phone = world.seed!.people.member.phone;
  for (const row of table.hashes() as { account: string; amount: string }[]) {
    const result = await backend.paybill(phone, row.amount, row.account);
    expect(result.status, JSON.stringify(result)).toBeLessThan(300);
  }
});

const localGroup = (page: Page) => page.getByRole("region", { name: "Local funds" });
const trustGroup = (page: Page) => page.getByRole("region", { name: "Trust funds" });
const columnLabels = async (region: ReturnType<typeof localGroup>) =>
  (await region.getByTestId("statement-column").allInnerTexts()).map((t) => t.replace(/^\s*\d+\.\s*/, "").trim());

When("I open the cash statement settings from Reports → Exports", async ({ page }) => {
  await page.goto("/admin/reports?mode=exports");
  await page.getByTestId("cash-statement-card").getByRole("link", { name: "Statement settings" }).click();
  await expect(page.getByRole("heading", { name: "Cash statement settings" })).toBeVisible();
});

When("I open the cash statement settings page", async ({ page }) => {
  await page.goto("/admin/statement-settings");
  await expect(page.getByRole("heading", { name: "Cash statement settings" })).toBeVisible();
});

When("I choose {string} as the LCB purpose and save it", async ({ page }, option: string) => {
  await page.getByRole("combobox", { name: "Local Church Budget purpose" }).click();
  await page.getByRole("option", { name: option }).click();
  await page.getByRole("button", { name: "Save Local Church Budget purpose" }).click();
  await expect(page.getByText("Cash statement settings saved.").first()).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Local Church Budget purpose" })).toHaveText(option);
});

When(
  "I drag {string} to the top of the local funds and save the column order",
  async ({ page, world }, label: string) => {
    const before = await columnLabels(localGroup(page));
    expect(before).toContain(label);
    const handle = localGroup(page).getByRole("button", { name: `Move ${label}` });
    // dnd-kit's keyboard sensor: pick up, move up once per place, drop. Each move
    // animates, and a key pressed mid-animation is lost, so the presses are paced.
    await handle.focus();
    await page.keyboard.press("Space");
    await page.waitForTimeout(300);
    for (let i = 0; i < before.indexOf(label); i++) {
      await page.keyboard.press("ArrowUp");
      await page.waitForTimeout(400);
    }
    await page.keyboard.press("Space");
    const expected = [label, ...before.filter((l) => l !== label)];
    await expect.poll(() => columnLabels(localGroup(page))).toEqual(expected);
    (world as StatementWorld).localOrder = expected;
    await page.getByRole("button", { name: "Save column order" }).click();
    await expect(page.getByText("Cash statement settings saved.").first()).toBeVisible();
    // The saved order survives a reload (the page reads it back from the server).
    await page.reload();
    await expect(localGroup(page).getByTestId("statement-column").first()).toBeVisible({ timeout: 60_000 });
    await expect.poll(() => columnLabels(localGroup(page)), { timeout: 30_000 }).toEqual(expected);
  },
);

Then(
  "the header preview lists {string} first and {string} first among the local funds",
  async ({ page }, trust: string, local: string) => {
    expect((await columnLabels(trustGroup(page)))[0]).toBe(trust);
    await expect(page.getByLabel("Header preview")).toContainText(`RECEIPT TOTAL · ${trust}`);
    expect((await columnLabels(localGroup(page)))[0]).toBe(local);
  },
);

When("I download the cash statement for the last {int} days as Excel", async ({ page, world }, days: number) => {
  await page.goto("/admin/reports?mode=exports");
  const card = page.getByTestId("cash-statement-card");
  await card.getByRole("group", { name: "Period" }).getByRole("button", { name: "Date range" }).click();
  await card.getByRole("group", { name: "Format" }).getByRole("button", { name: "Excel" }).click();
  await card.getByLabel("From").fill(nairobiDate(days - 1));
  await card.getByLabel("To").fill(nairobiDate(0));
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    card.getByRole("button", { name: "Generate Cash Statement" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/);
  (world as StatementWorld).workbook = readXlsx(readFileSync(await download.path()));
});

function workbook(world: unknown): Workbook {
  const w = (world as StatementWorld).workbook;
  if (!w) throw new Error("no statement downloaded");
  return w;
}

Then(
  "today's sheet has the column headers {string}, then the local funds in my order",
  async ({ world }, trust: string) => {
    const book = workbook(world);
    expect(book.sheetNames.slice(-3)).toEqual(["Weekly summary", "Daily totals", "Summary"]);
    const sheet = book.sheet(nairobiDate(0));
    const local = (world as StatementWorld).localOrder!;
    const headers = rowValues(sheet, 3, 3 + 1 + local.length);
    expect(headers).toEqual(["NAME", "RECEIPT No.", "RECEIPT TOTAL", trust, ...local]);
  },
);

function summaryRow(world: unknown, label: string): number {
  const sheet = workbook(world).sheet("Summary");
  for (const [ref, value] of sheet.cells) if (ref.startsWith("A") && value === label) return Number(ref.slice(1));
  throw new Error(`"${label}" is not on the Summary sheet: ${columnA(sheet).join(" | ")}`);
}

Then("the Summary sheet shows {string} with {int}", async ({ world }, label: string, amount: number) => {
  const row = summaryRow(world, label);
  expect(workbook(world).sheet("Summary").cells.get(`B${row}`)).toBe(amount);
});

Then(
  "the Summary sheet lists every local department and a local total of {int}",
  async ({ world }, total: number) => {
    const summary = workbook(world).sheet("Summary");
    const start = summaryRow(world, "OTHER DEPARTMENT COLLECTIONS");
    const local = (world as StatementWorld).localOrder!;
    expect(local.map((_, i) => summary.cells.get(`A${start + 1 + i}`))).toEqual(local);
    const sum = local.reduce((acc, _, i) => acc + Number(summary.cells.get(`B${start + 1 + i}`) ?? 0), 0);
    expect(sum).toBe(total);
    expect(summary.cells.get(`B${summaryRow(world, "TOTAL LOCAL COLLECTIONS")}`)).toBe(total);
  },
);

const WEEK = /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d{2} \w{3}( \d{4})? – (Sun|Mon|Tue|Wed|Thu|Fri|Sat) \d{2} \w{3} \d{4}$/;

Then("the {string} sheet has Sunday–Saturday weeks adding up to {int}", async ({ world }, name: string, total: number) => {
  const sheet = workbook(world).sheet(name);
  const labels = columnA(sheet, 4);
  expect(labels.at(-1)).toBe("RANGE TOTAL");
  const weeks = labels.slice(0, -1) as string[];
  expect(weeks.length).toBeGreaterThanOrEqual(2);
  for (const week of weeks) expect(week).toMatch(WEEK);
  // Every full week starts on a Sunday and ends on a Saturday.
  for (const week of weeks.slice(1, -1)) expect(week).toMatch(/^Sun .* – Sat /);
  const sum = weeks.reduce((acc, _, i) => acc + Number(sheet.cells.get(`B${4 + i}`)), 0);
  expect(sum).toBe(total);
  expect(sheet.cells.get(`B${4 + weeks.length}`)).toBe(total);
});

Then(
  "the {string} sheet lists today with {int} and a range total of {int}",
  async ({ world }, name: string, amount: number, total: number) => {
    const sheet = workbook(world).sheet(name);
    const today = new Date(`${nairobiDate(0)}T12:00:00Z`);
    const label = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "short", year: "numeric" })
      .format(today).replace(/,/g, "");
    expect(rowValues(sheet, 4, 2)).toEqual([label, amount]);
    expect(rowValues(sheet, 5, 2)).toEqual(["RANGE TOTAL", total]);
  },
);

Then("the LCB purpose picker and the column order are read-only", async ({ page }) => {
  await expect(page.getByRole("combobox", { name: "Local Church Budget purpose" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Save Local Church Budget purpose" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Move / })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save column order" })).toHaveCount(0);
  await expect(page.getByText("Only the treasurer or an admin can change this.")).toHaveCount(2);
});
