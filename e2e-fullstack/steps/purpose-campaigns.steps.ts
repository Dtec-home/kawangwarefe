/**
 * Purpose campaigns, count-from and "keep in both" (ADR-0021, REPORTS_STATEMENT_WHATSAPP S7).
 *
 * The department, its purposes and the desk gifts are set up through the real
 * GraphQL API; the purpose campaign the story is about is drafted in the form,
 * where the scope preview is checked, and approved by the pastor in the browser.
 */

import { Page } from "@playwright/test";
import { Given, Then, When, expect } from "../support/fixtures";
import type { World } from "../support/fixtures";
import type { Backend } from "../support/backend";
import { kes, knownCampaign, refOf, rememberCampaign, tokenOf } from "../support/campaigns";

const SLOW = { timeout: 30_000 };
const REF = "id slug title paybillCode categoryId purposeId";

type ScopeWorld = World & { s7?: { categoryId: string; purposes: Record<string, string> } };

function scope(world: World) {
  const s7 = (world as ScopeWorld).s7;
  if (!s7) throw new Error("the scenario has no department set up for purpose campaigns");
  return s7;
}

async function ok(backend: Backend, query: string, variables: Record<string, unknown>, token: string) {
  const result = await backend.graphql(query, variables, token);
  expect(result.errors, JSON.stringify(result.errors)).toBeFalsy();
  return result.data;
}

/** Created by the treasurer, approved by the pastor: the backfill runs on approval as in production. */
async function approvedCampaign(backend: Backend, world: World, input: Record<string, unknown>) {
  const treasurer = await tokenOf(backend, world, "treasurer");
  const created = await ok(
    backend,
    `mutation($input: CampaignInput!) { createCampaign(input: $input) { success message campaign { ${REF} } } }`,
    { input: { targetAmount: "100000", isPublic: true, allowPledges: true, ...input } },
    treasurer,
  );
  expect(created.createCampaign.success, created.createCampaign.message).toBe(true);
  const campaign = refOf(created.createCampaign.campaign);
  const submitted = await ok(backend, `mutation($id: ID!) { submitCampaign(id: $id) { success message } }`,
    { id: campaign.id }, treasurer);
  expect(submitted.submitCampaign.success, submitted.submitCampaign.message).toBe(true);
  const pastor = await tokenOf(backend, world, "pastor");
  const approved = await ok(backend, `mutation($id: ID!) { approveCampaign(id: $id) { success message } }`,
    { id: campaign.id }, pastor);
  expect(approved.approveCampaign.success, approved.approveCampaign.message).toBe(true);
  rememberCampaign(world, campaign);
  return campaign;
}

Given(
  "the department {string} with code {string} has the purposes {string} and {string}",
  async ({ backend, world }, name: string, code: string, first: string, second: string) => {
    const admin = await tokenOf(backend, world, "admin");
    // Like COMBINED in production: every gift names its purpose.
    const made = await ok(
      backend,
      `mutation($n: String!, $c: String!) { createCategory(name: $n, code: $c, routingMode: "REQUIRES_PURPOSE") {
         success message category { id } } }`,
      { n: name, c: code },
      admin,
    );
    expect(made.createCategory.success, made.createCategory.message).toBe(true);
    const categoryId = String(made.createCategory.category.id);
    const purposes: Record<string, string> = {};
    for (const purpose of [first, second]) {
      const created = await ok(
        backend,
        `mutation($c: ID!, $n: String!) { createDepartmentPurpose(categoryId: $c, name: $n, code: $n) {
           success message purpose { id } } }`,
        { c: categoryId, n: purpose },
        admin,
      );
      expect(created.createDepartmentPurpose.success, created.createDepartmentPurpose.message).toBe(true);
      purposes[purpose] = String(created.createDepartmentPurpose.purpose.id);
    }
    (world as ScopeWorld).s7 = { categoryId, purposes };
  },
);

Given(
  "the desk has recorded {string} gifts of KES {int} for {string}, KES {int} for {string} and KES {int} with no purpose",
  async ({ backend, world }, _department: string, a: number, first: string, b: number, second: string, c: number) => {
    const treasurer = await tokenOf(backend, world, "treasurer");
    const { categoryId, purposes } = scope(world);
    const phone = world.seed!.people.member.phone;
    // The department needs a purpose for each gift, so the untargeted gift goes in as a walk-in.
    const gifts: [number, string | null][] = [[a, purposes[first]], [b, purposes[second]], [c, null]];
    for (const [amount, purposeId] of gifts) {
      const result = await ok(
        backend,
        `mutation($a: String!, $c: ID!, $p: ID, $ph: String, $n: String) {
           createManualContribution(amount: $a, categoryId: $c, purposeId: $p, phoneNumber: $ph, giverName: $n,
                                    entryType: "cash") { success message } }`,
        { a: String(amount), c: categoryId, p: purposeId, ph: purposeId ? phone : null, n: purposeId ? null : "Walk-in" },
        treasurer,
      );
      expect(result.createManualContribution.success, result.createManualContribution.message).toBe(true);
    }
  },
);

Given(
  "the department campaign {string} with code {string} for {string} has been approved",
  async ({ backend, world }, title: string, code: string, _department: string) => {
    await approvedCampaign(backend, world, {
      title, paybillCode: code, categoryId: scope(world).categoryId, countingMode: "DEPARTMENT", countFromMode: "ALL",
    });
  },
);

Given(
  "the purpose campaign {string} with code {string} for {string} purpose {string} that moves its money has been approved",
  async ({ backend, world }, title: string, code: string, _department: string, purpose: string) => {
    const { categoryId, purposes } = scope(world);
    await approvedCampaign(backend, world, {
      title, paybillCode: code, categoryId, purposeId: purposes[purpose], countingMode: "PURPOSE",
      countFromMode: "ALL", alsoInDepartmentCampaign: false,
    });
  },
);

When(
  "I draft the purpose campaign {string} for {string} purpose {string} with code {string} counting all past giving",
  async ({ page }, title: string, department: string, purpose: string, code: string) => {
    await page.goto("/admin/campaigns/new");
    await page.locator("#campaign-title").fill(title);
    await page.locator("#campaign-department").click();
    await page.getByRole("option", { name: department, exact: true }).click();
    await page.locator("#campaign-purpose").click(SLOW);
    await page.getByRole("option", { name: purpose, exact: true }).click();
    await page.locator("#campaign-target").fill("50000");
    await page.locator("#campaign-code").fill(code);
    await page.locator("#campaign-summary").fill(`Help us with ${title}`);
    // The radios are visually hidden; people click their cards.
    await page.getByText(`All ${purpose} giving`, { exact: true }).click(SLOW);
    await page.getByText("All past giving", { exact: true }).click();
  },
);

When("I choose to also keep the purpose's money in {string}", async ({ page }, title: string) => {
  await page.getByText(`Also keep this purpose's money in ${title}`, { exact: true }).click();
});

Then(
  "the scope preview says {string} starts with KES {int} and {string} goes from KES {int} to KES {int}",
  async ({ page }, _title: string, start: number, department: string, now: number, after: number) => {
    const preview = page.getByTestId("campaign-scope-preview");
    await expect(preview).toContainText(`Starts with ${kes(start)}`, SLOW);
    await expect(page.getByTestId("campaign-scope-department-change")).toHaveText(
      `${department}: ${kes(now)} now, ${kes(after)} after.`,
      SLOW,
    );
  },
);

When("I save the campaign as a draft", async ({ page, backend, world }) => {
  await page.getByRole("button", { name: "Save as draft" }).click();
  await expect(page).toHaveURL(/\/admin\/campaigns\/\d+/, SLOW);
  const id = page.url().match(/\/admin\/campaigns\/(\d+)/)![1];
  const token = await tokenOf(backend, world, "admin");
  const data = await ok(
    backend,
    `query($id: ID!) { campaign(id: $id) { ${REF} countingMode countFromMode alsoInDepartmentCampaign } }`,
    { id },
    token,
  );
  expect(data.campaign).toMatchObject({ countingMode: "PURPOSE", countFromMode: "ALL", alsoInDepartmentCampaign: true });
  rememberCampaign(world, refOf(data.campaign));
});

Then("the campaign overview says it shares money with {string}", async ({ page }, other: string) => {
  await expect(page.getByTestId("shares-money").first()).toContainText(`Shares money with ${other}.`, SLOW);
});

When("I open the campaigns list", async ({ page }) => {
  await page.goto("/admin/campaigns");
});

function listRow(page: Page, title: string) {
  return page.locator("tr", { has: page.getByRole("link", { name: title, exact: true }) });
}

Then(
  /^the campaigns list shows "(.+)" with KES (\d+) raised, sharing money with "(.+)"$/,
  async ({ page, world }, title: string, raised: string, other: string) => {
    knownCampaign(world, title);
    const row = listRow(page, title);
    await expect(row).toContainText(kes(Number(raised)), SLOW);
    await expect(row.getByTestId("shares-money")).toContainText(`Shares money with ${other}.`);
  },
);

Then(
  /^the campaigns list shows "(.+)" with KES (\d+) raised and no shared money$/,
  async ({ page }, title: string, raised: string) => {
    const row = listRow(page, title);
    await expect(row).toContainText(kes(Number(raised)), SLOW);
    await expect(row.getByTestId("shares-money")).toHaveCount(0);
  },
);
