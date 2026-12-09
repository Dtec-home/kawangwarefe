/**
 * Transfers count on campaigns, full stack (ADR-0025, FAMILY_GIVING S2): the
 * new transfer dialog names the campaign, approval stamps it, and the campaign
 * (API and public page) shows the money as one line from the source fund.
 */

import { Given, Then, When, expect } from "../support/fixtures";
import { campaignAsStaff, campaignThroughApi, knownCampaign } from "../support/campaigns";

const dialogOf = (page: import("@playwright/test").Page) =>
  page.getByRole("dialog", { name: "Move money between funds" });

Given(
  "the approved department campaign {string} with code {string} for {string}",
  async ({ backend, world }, title: string, code: string, department: string) => {
    await campaignThroughApi(backend, world, { title, code, department, stage: "approved", countingMode: "DEPARTMENT" });
  },
);

When(
  "I start a transfer of {int} from {string} to {string} because {string}",
  async ({ page }, amount: number, from: string, to: string, reason: string) => {
    await page.getByRole("button", { name: "New transfer" }).click();
    const dialog = dialogOf(page);
    await dialog.getByLabel("From department", { exact: true }).selectOption({ label: from });
    await expect(dialog.getByTestId("ft-available")).toHaveText(/Available: KES/);
    await dialog.getByLabel("To department", { exact: true }).selectOption({ label: to });
    await dialog.getByLabel("Amount", { exact: true }).fill(String(amount));
    await dialog.getByLabel("Reason", { exact: true }).fill(reason);
  },
);

Then("the dialog says the transfer counts towards {string}", async ({ page }, title: string) => {
  const dialog = dialogOf(page);
  await expect(dialog.getByTestId("ft-campaign-preview")).toHaveText(`Counts towards: ${title}`);
  await expect(dialog.getByLabel("Campaign", { exact: true })).toHaveValue("");
});

When("I send the transfer request", async ({ page }) => {
  const dialog = dialogOf(page);
  await dialog.getByRole("button", { name: "Request transfer" }).click();
  await expect(dialog).toBeHidden();
});

Then(
  "the campaign {string} has raised {int} with no givers",
  async ({ backend, world }, title: string, amount: number) => {
    const campaign = await campaignAsStaff(backend, world, knownCampaign(world, title).id);
    expect(Number(campaign.progress.raised)).toBe(amount);
    expect(campaign.progress.donorCount).toBe(0);
    expect(campaign.progress.giftCount).toBe(0);
  },
);

When("I open the public page of {string}", async ({ page, world }, title: string) => {
  await page.goto(`/campaigns/${knownCampaign(world, title).slug}`);
});

Then(
  "it lists {string} moved in from other funds with {string}",
  async ({ page }, label: string, amount: string) => {
    const card = page.getByTestId("moved-in");
    await expect(card).toContainText("Moved in from other funds");
    const line = card.getByTestId("moved-in-line").filter({ hasText: label });
    await expect(line).toContainText(amount);
  },
);
