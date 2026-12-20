/**
 * Report writers, full stack (FAMILY_GIVING S1, ADR-0024): a leader names a
 * writer in the "Report writers" dialog; the writer writes and submits; the
 * pastor sees "Prepared by … on behalf of …" on screen and in the Word file.
 */

import { readFile } from "node:fs/promises";
import { Then, When, expect } from "../support/fixtures";
import { switchUserInBrowser } from "../support/campaigns";
import { dismissTours } from "../support/desk";
import { docxLines } from "../support/docx-text";
import { reportCard, trackerRow } from "../support/department-reports";
import { memberMenuItem } from "../support/menu";

const TOURS = ["admin_department_reports_v1"];

async function openWritersDialog(page: import("@playwright/test").Page, department: string) {
  await reportCard(page, department).getByRole("button", { name: /Report writers/ }).click();
  const dialog = page.getByTestId("manage-writers-dialog");
  await expect(dialog).toBeVisible();
  return dialog;
}

When(
  "I name {string} as a report writer for {string}",
  async ({ page }, name: string, department: string) => {
    const dialog = await openWritersDialog(page, department);
    await dialog.getByLabel(/Search members/).fill(name.split(" ")[0]);
    const candidate = dialog.getByTestId("writer-candidates").getByRole("listitem").filter({ hasText: name });
    await candidate.getByRole("button", { name: /Add/ }).click();
    await expect(dialog.getByTestId("writers-list")).toContainText(name);
    await page.keyboard.press("Escape");
  },
);

When(
  "I remove {string} as a report writer for {string}",
  async ({ page }, name: string, department: string) => {
    const dialog = await openWritersDialog(page, department);
    await dialog.getByRole("button", { name: `Remove ${name}` }).click();
    await expect(dialog).toContainText(/Nobody yet/);
    await page.keyboard.press("Escape");
  },
);

Then(
  "the {string} card lists the writer {string}",
  async ({ page }, department: string, name: string) => {
    await expect(reportCard(page, department)).toContainText(`Writers: ${name}`);
  },
);

Then("the {string} card lists no writers", async ({ page }, department: string) => {
  await expect(reportCard(page, department)).not.toContainText("Writers:");
});

When("the member signs in", async ({ page, backend, world }) => {
  await switchUserInBrowser(page, backend, world, "member");
});

When("the member signs in and opens Department Reports from the menu", async ({ page, backend, world }) => {
  await switchUserInBrowser(page, backend, world, "member");
  await dismissTours(backend, page, TOURS);
  // A new member is greeted by the welcome screens first.
  const skip = page.getByRole("dialog", { name: /Welcome/ }).getByRole("button", { name: "Skip" });
  if (await skip.isVisible({ timeout: 5_000 }).catch(() => false)) await skip.click();
  // The member menu lists it under "Admin shortcuts", in either look.
  await (await memberMenuItem(page, "member.department-reports")).first().click();
  await expect(page).toHaveURL(/\/admin\/department-reports$/);
});

Then("Department Reports is closed to the member", async ({ page }) => {
  // The route guard sends a member who neither leads nor writes back home.
  await page.goto("/admin/department-reports");
  await expect(page).toHaveURL(/\/dashboard/);
  await expect((await memberMenuItem(page, "member.dashboard")).first()).toBeVisible();
  await expect(await memberMenuItem(page, "member.department-reports")).toHaveCount(0);
});

Then("the {string} card says {string}", async ({ page }, department: string, text: string) => {
  await expect(reportCard(page, department).getByTestId("writing-on-behalf")).toHaveText(text);
});

When(
  "the pastor opens the {string} report from the tracker for {string}",
  async ({ page, backend, world }, department: string, period: string) => {
    await switchUserInBrowser(page, backend, world, "pastor");
    await dismissTours(backend, page, TOURS);
    await page.goto(`/admin/department-reports/period/${world.values[`period.${period}`]}`);
    await trackerRow(page, department).getByRole("link", { name: "Open" }).click();
    await expect(page).toHaveURL(/\/admin\/department-reports\/\d+$/);
    await expect(page.getByTestId("dept-report-status")).toHaveText("Submitted");
  },
);

Then("the report says {string}", async ({ page }, line: string) => {
  await expect(page.getByTestId("prepared-line")).toHaveText(line);
});

Then("the downloaded Word report says {string}", async ({ page }, line: string) => {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download Word" }).click(),
  ]);
  const lines = docxLines(await readFile((await download.path())!));
  expect(lines).toContain(line);
  // Back to the tracker, where the approve step opens the report again.
  await page.goBack();
});
