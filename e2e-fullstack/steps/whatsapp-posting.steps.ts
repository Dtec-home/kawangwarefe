/**
 * ADR-0023: WhatsApp posting switched in the app (WHATSAPP_POSTS_FIX S6).
 *
 * The church switches on /admin/whatsapp-posts and the campaign switches on the
 * campaign's WhatsApp posts tab, end to end against the fake gateway.
 */

import { Given, Then, When, expect } from "../support/fixtures";
import { seededPerson } from "../support/campaigns";
import { nthPost, postsTo } from "../support/additions";

const churchSwitch = (page: import("@playwright/test").Page, label: string) =>
  page.getByTestId("church-posting").getByRole("switch", { name: label, exact: true });
const campaignSwitch = (page: import("@playwright/test").Page, label: string) =>
  page.getByTestId("campaign-posting").getByRole("switch", { name: label, exact: true });
const STATUS: Record<string, string> = {
  "Daily totals": "totals",
  "Post the totals when a gift arrives": "giftTrigger",
  "Long list": "list",
  "Tag givers in the shout-out": "tagging",
};

// ── the church ──
Given("posting after a gift is on for the church", async ({ backend }) => {
  await backend.runJob("posting", { gift_trigger_enabled: true });
});

Given("the long list is on for the church", async ({ backend }) => {
  await backend.runJob("posting", { list_enabled: true });
});

When("I switch on {string} for the church", async ({ page }, label: string) => {
  const toggle = churchSwitch(page, label);
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(toggle).toBeEnabled();  // saved: the switch is free again
});

Then("{string} is on for the church", async ({ page }, label: string) => {
  await expect(churchSwitch(page, label)).toHaveAttribute("aria-checked", "true");
});

Then("{string} is off for the church", async ({ page }, label: string) => {
  await expect(churchSwitch(page, label)).toHaveAttribute("aria-checked", "false");
});

When("I reload the page", async ({ page }) => {
  await page.reload();
});

// ── a campaign ──
When("I switch off {string} for the campaign", async ({ page }, label: string) => {
  const toggle = campaignSwitch(page, label);
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(toggle).toBeEnabled();
});

Then("the campaign's {string} status says {string}", async ({ page }, label: string, text: string) => {
  await expect(page.getByTestId(`posting-${STATUS[label]}-status`)).toHaveText(text);
});

Then("{string} is off for the campaign", async ({ page }, label: string) => {
  await expect(campaignSwitch(page, label)).toHaveAttribute("aria-checked", "false");
});

Then("{string} is on for the campaign", async ({ page }, label: string) => {
  await expect(campaignSwitch(page, label)).toHaveAttribute("aria-checked", "true");
});

// ── what reached the group ──
When("the evening posts run at {string}", async ({ backend }, at: string) => {
  await backend.runJob("profile-posts", { at });
});

Then("the group {string} got {int} totals post after a gift", async ({ backend }, group: string, count: number) => {
  await nthPost(backend, group, "gift:", count);
  expect(await postsTo(backend, group, "gift:")).toHaveLength(count);
});

Then(
  "that post names the {word} in the list and tags them once in the shout-out",
  async ({ backend, world }, key: string) => {
    const person = seededPerson(world, key);
    const [post] = await postsTo(backend, "120363000000000001@g.us", "gift:");
    const [list, shoutOut = ""] = post.body.split("🙏");
    expect(list).toContain(person.name);
    expect(list).not.toContain(person.phone);
    expect(shoutOut).toContain(`@${person.phone}`);
    expect(post.body.split(`@${person.phone}`)).toHaveLength(2);
    expect(post.mentions).toEqual([person.phone]);
  },
);

Then("nothing was posted to the group {string}", async ({ backend }, group: string) => {
  expect(await postsTo(backend, group)).toEqual([]);
});

Then("the group {string} got a totals post and then a long list", async ({ backend }, group: string) => {
  await nthPost(backend, group, "list:", 1);
  const kinds = (await postsTo(backend, group)).map((post) => post.idempotency_key.split(":")[0]);
  expect(kinds).toEqual(["totals", "list"]);
});

Then(
  "the long list to {string} names the {word} and tags nobody",
  async ({ backend, world }, group: string, key: string) => {
    const person = seededPerson(world, key);
    const [post] = await postsTo(backend, group, "list:");
    expect(post.body).toContain(person.name);
    expect(post.body).not.toContain(person.phone);
    expect(post.body).not.toContain("🙏");
    expect(post.mentions).toEqual([]);
  },
);
