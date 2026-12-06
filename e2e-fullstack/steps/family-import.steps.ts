/**
 * Family list import, full stack (FAMILY_GIVING S3, ADR-0026): paste the
 * list, review, apply, add a waiting parent, and the parent sees the children.
 */

import { Then, When, expect } from "../support/fixtures";
import { switchUserInBrowser } from "../support/campaigns";

const rowOf = (page: import("@playwright/test").Page, child: string) =>
  page.getByTestId("family-import-row").filter({ hasText: child });

When("I open Families", async ({ page }) => {
  await page.goto("/admin/members/family-import");
  await expect(page.getByRole("heading", { name: "Families" })).toBeVisible();
});

When("I read the list:", async ({ page }, list: string) => {
  await page.getByLabel("Or paste the list").fill(list);
  await page.getByRole("button", { name: "Read the list" }).click();
  await expect(page.getByTestId("family-import-row").first()).toBeVisible();
});

Then(
  "the import shows {int} children with {int} ready and {int} waiting",
  async ({ page }, total: number, ready: number, waiting: number) => {
    const summary = page.getByTestId("family-import-summary");
    await expect(summary).toContainText(`${total} children · ${ready} ready`);
    await expect(summary).toContainText(`${waiting} waiting`);
  },
);

Then("the import shows {int} applied", async ({ page }, applied: number) => {
  await expect(page.getByTestId("family-import-summary")).toContainText(`${applied} applied`);
});

Then("the row for {string} says {string}", async ({ page }, child: string, text: string) => {
  await expect(rowOf(page, child)).toContainText(text);
});

When("I apply the ready rows", async ({ page }) => {
  await page.getByRole("button", { name: /^Apply \d+ ready$/ }).click();
  await expect(page.getByRole("button", { name: "Undo import" })).toBeVisible();
});

When(
  "I add the waiting parent {string} with the phone number {string}",
  async ({ page }, parent: string, phone: string) => {
    await rowOf(page, parent).getByRole("button", { name: "Review" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("First name").first()).toHaveValue(parent.split(" ")[0]);
    await dialog.getByLabel("Phone number").fill(phone);
    await dialog.getByRole("button", { name: "Add as a new member on apply" }).click();
    await expect(dialog).toContainText("Will be added");
    await dialog.getByRole("button", { name: "Done" }).click();
  },
);

When("the member signs in and opens My Family", async ({ page, backend, world }) => {
  await switchUserInBrowser(page, backend, world, "member");
  await page.goto("/profile/family");
  const skip = page.getByRole("dialog", { name: /Welcome/ }).getByRole("button", { name: "Skip" });
  if (await skip.isVisible({ timeout: 5_000 }).catch(() => false)) await skip.click();
});

Then("the family lists {string} and {string}", async ({ page }, first: string, second: string) => {
  const list = page.getByRole("list", { name: "Dependents list" });
  await expect(list).toContainText(first);
  await expect(list).toContainText(second);
});

Then("{string} has the parents {string}", async ({ page }, child: string, parents: string) => {
  const item = page.getByRole("list", { name: "Children and their parents" }).getByRole("listitem").filter({ hasText: child });
  await expect(item).toContainText(`Parents: ${parents}`);
});
