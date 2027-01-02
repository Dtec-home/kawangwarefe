/** The church roll, full stack: upload the clerk's list, decide, apply, undo. */

import { Then, When, expect } from "../support/fixtures";

const summary = (page: import("@playwright/test").Page) => page.getByTestId("church-roll-summary");

When("I open the church roll", async ({ page }) => {
  await page.goto("/admin/members/church-roll");
  await expect(page.getByRole("heading", { name: "Church roll", level: 1 })).toBeVisible();
});

When("I upload the clerk's list:", async ({ page, world }, list: string) => {
  const text = list.replaceAll("<mary>", world.seed!.people.member.phone);
  await page
    .getByLabel(/clerk's list/)
    .setInputFiles({ name: "roll.csv", mimeType: "text/csv", buffer: Buffer.from(text) });
  await page.getByRole("button", { name: "Read the list" }).click();
  await expect(summary(page)).toBeVisible();
});

Then(
  "the church roll shows {int} people with {int} ready and {int} to decide",
  async ({ page }, total: number, ready: number, review: number) => {
    await expect(summary(page)).toContainText(`${total} people · ${ready} ready`);
    await expect(summary(page)).toContainText(`${review} need a decision`);
  },
);

Then("the list cannot be applied yet", async ({ page }) => {
  await expect(page.getByRole("button", { name: /^Apply \d+ people$/ })).toBeDisabled();
});

When("I leave out {string}", async ({ page }, name: string) => {
  const row = page.getByTestId("church-roll-row").filter({ hasText: name });
  await row.getByRole("button", { name: "Leave out" }).click();
  await expect(summary(page)).toContainText("0 need a decision");
});

When("I apply the church roll", async ({ page }) => {
  await page.getByRole("button", { name: /^Apply \d+ people$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Apply" }).click();
  await expect(page.getByRole("button", { name: "Undo this list" })).toBeVisible();
});

When("I undo the church roll", async ({ page }) => {
  await page.getByRole("button", { name: "Undo this list" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Undo this list" }).click();
  await expect(summary(page)).toContainText("undone");
});

Then("{int} people are church members", async ({ page }, count: number) => {
  await expect(page.getByText(new RegExp(`^${count} church members, `))).toBeVisible();
});

Then("the giving split has a line for {string}", async ({ page }, label: string) => {
  await expect(page.getByRole("cell", { name: label, exact: true })).toBeVisible();
});

When("I leave out everyone not found", async ({ page }) => {
  await page.getByRole("button", { name: /^Leave all \d+ out$/ }).click();
  await expect(summary(page)).toContainText("(0 new)");
});
