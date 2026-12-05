/**
 * S6: WhatsApp post profiles — the profiles page, the campaign tab, preview,
 * send now, scheduled long lists in parts, history (REPORTS_STATEMENT_WHATSAPP §S6, ADR-0020).
 */

import { Given, Then, When, expect } from "../support/fixtures";
import { postsTo } from "../support/additions";
import { knownCampaign, seededPerson, tokenOf } from "../support/campaigns";

const CREATE = `mutation($i: WhatsAppPostProfileInput!) {
  createWhatsappPostProfile(input: $i) { success message profile { id } } }`;
const ATTACH = `mutation($c: ID!, $l: ID) {
  setCampaignPostProfiles(campaignId: $c, listProfileId: $l) { success message } }`;

When("I open Admin → Post profiles", async ({ page }) => {
  await page.goto("/admin");
  await page.locator("aside").getByRole("button", { name: "Post profiles", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/whatsapp-profiles$/);
  await expect(page.getByRole("heading", { name: "WhatsApp post profiles", level: 1 })).toBeVisible();
});

When(
  "I create a long-list profile {string} posting once a day at {string} sorted by name",
  async ({ page }, name: string, time: string) => {
    await page.getByRole("button", { name: "Long-list profile" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Name", { exact: true }).fill(name);
    await expect(dialog.getByLabel("Posts", { exact: true })).toHaveValue("list");
    await expect(dialog.getByLabel("Belongs to", { exact: true }).locator("option:checked")).toHaveText("Church");
    await expect(dialog.locator("#post-final-time")).toHaveValue(time);
    await dialog.getByLabel("Order", { exact: true }).selectOption("name");
    await dialog.getByRole("button", { name: "Save profile" }).click();
    await expect(dialog).toBeHidden();
  },
);

Then(
  "the long-list profiles include {string} used by {int} campaigns",
  async ({ page }, name: string, count: number) => {
    const row = page.getByRole("list", { name: "Long list profiles" }).getByTestId("post-profile-row")
      .filter({ hasText: name });
    await expect(row).toContainText(`Used by ${count} campaigns`);
    await expect(row).toContainText("The campaign's own group");
  },
);

When(
  "I choose the long-list profile {string} and save",
  async ({ page }, name: string) => {
    const card = page.getByTestId("post-card-list");
    await expect(card.getByLabel("Profile", { exact: true }).locator("option", { hasText: name })).toHaveCount(1);
    await card.getByLabel("Profile", { exact: true }).selectOption({ label: name });
    await card.getByRole("button", { name: "Save", exact: true }).click();
  },
);

When("I preview the long list", async ({ page }) => {
  const card = page.getByTestId("post-card-list");
  await expect(card.getByText("On", { exact: true })).toBeVisible();
  await card.getByRole("button", { name: "Preview" }).click();
});

Then("the long-list preview names the {word} with {string}", async ({ page, world }, key: string, amount: string) => {
  const person = seededPerson(world, key);
  const part = page.getByTestId("post-card-list").getByTestId("post-preview-part").first();
  // Givers who allow it are tagged (@number, shown as their name in WhatsApp); others are named.
  await expect(part).toContainText(new RegExp(`(${person.name}|@${person.phone}) – ${amount}`));
  await expect(page.getByTestId("post-card-list")).toContainText("Group 120363000000000001@g.us");
});

When("I send the long list now", async ({ page }) => {
  await page.getByTestId("post-card-list").getByRole("button", { name: "Send now", exact: true }).click();
});

Then(
  "the long-list post sent now to {string} names the {word}",
  async ({ backend, world }, group: string, key: string) => {
    const person = seededPerson(world, key);
    await expect.poll(async () => (await postsTo(backend, group, "list-now:")).length).toBe(1);
    const [post] = await postsTo(backend, group, "list-now:");
    expect(post.body).toContain("Shamba Land");
    expect(post.body).toMatch(new RegExp(`${person.name}|@${person.phone}`));
  },
);

Then("the post history shows a sent long list by {string}", async ({ page }, profile: string) => {
  const row = page.getByTestId("post-history-row").first();
  await expect(row).toContainText("Long list");
  await expect(row).toContainText(profile);
  await expect(row).toContainText("sent");
});

Then(
  "the post history shows a sent long list by {string} in more than {int} part",
  async ({ page }, profile: string, parts: number) => {
    const row = page.getByTestId("post-history-row").filter({ hasText: profile }).first();
    await expect(row).toContainText("sent");
    const cells = row.getByRole("cell");
    const shown = Number(await cells.nth(5).innerText());
    expect(shown).toBeGreaterThan(parts);
  },
);

Given(
  "{string} follows the long-list profile {string} at {string} with the long list on",
  async ({ backend, world }, title: string, name: string, time: string) => {
    const token = await tokenOf(backend, world, "admin");
    const created = await backend.graphql(CREATE, {
      i: { name, kind: "list", scheduleKind: "daily", finalPostTime: time, onlyWhenChanged: true },
    }, token);
    const result = created.data.createWhatsappPostProfile;
    expect(result.success, result.message).toBe(true);
    const attached = await backend.graphql(ATTACH, { c: knownCampaign(world, title).id, l: result.profile.id }, token);
    expect(attached.data.setCampaignPostProfiles.success).toBe(true);
    // ADR-0023: the campaign's long list is on by default; the church switch decides.
    await backend.runJob("posting", { list_enabled: true });
  },
);

When(
  "the post profiles run at {string} with messages of at most {int} characters",
  async ({ backend }, at: string, maxChars: number) => {
    await backend.runJob("profile-posts", { at, maxChars });
  },
);

Then(
  "the group {string} got the long list once, in numbered parts",
  async ({ backend }, group: string) => {
    const parts = await postsTo(backend, group, "list:");
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.map((p) => p.idempotency_key.split(":").pop())).toEqual(parts.map((_, i) => `p${i + 1}`));
    expect(new Set(parts.map((p) => p.idempotency_key.replace(/:p\d+$/, ""))).size).toBe(1);
  },
);
