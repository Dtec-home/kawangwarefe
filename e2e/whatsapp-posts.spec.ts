/**
 * WhatsApp totals posts and shout-outs (WA-3, WA-2 web), mocked GraphQL.
 *
 * US-21 a member switches off being tagged, in their profile.
 * US-22 an admin sets when the totals post goes, church-wide.
 * ADR-0023 (WHATSAPP_POSTS_FIX US-4, US-5, US-7): the church and campaign posting
 * switches save on flip, one field at a time, and survive a reload.
 * US-23 an admin picks the blocks, their order and the texts, with a live preview.
 *
 * Desktop and 390 px. Plan: DEPARTMENT_REPORTS/03_ADDITIONS_FUNDS_WHATSAPP.md.
 */

import { test, expect } from "@playwright/test";
import { fakeWhatsAppPosts, noSidewaysScroll, unnamedControls } from "./helpers/whatsapp-posts";

// The dev server compiles each route on first hit; give cold starts room.
test.describe.configure({ timeout: 90_000 });

const CAMPAIGN_TAB = "/admin/campaigns/9?tab=whatsapp-posts";

test.describe("WhatsApp posts — desktop", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("the admin sets the church schedule, blocks and group with a live preview (US-22, US-23)", async ({ page }) => {
    const state = await fakeWhatsAppPosts(page, { persona: "admin" });
    await page.goto("/admin/whatsapp-posts");
    await expect(page.getByRole("heading", { name: "WhatsApp posts", level: 1 })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("schedule-summary")).toHaveText("Hourly 08:00–20:00 when something changed, plus 23:50");
    await expect(page.getByTestId("totals-preview")).toContainText("Today: KES 5,000 from 3 givers");
    await expect(page.getByTestId("totals-preview").locator("strong")).toHaveText("📢 Church Building");

    // The admins-only link: the sidebar in classic; Settings › WhatsApp › Default posts in the new look (S6).
    if (test.info().project.metadata?.uiLook === "new") {
      await expect(page.getByRole("navigation", { name: "WhatsApp pages" }).getByRole("link", { name: "Default posts" }))
        .toHaveAttribute("aria-current", "page");
    } else {
      await expect(page.locator("aside").getByRole("button", { name: "WhatsApp posts" })).toBeVisible();
    }

    await page.getByLabel("At fixed times").check();
    await page.getByRole("button", { name: "Add a time" }).click();
    await page.getByRole("button", { name: "Add a time" }).click();
    await expect(page.getByLabel("Fixed time 1")).toHaveValue("12:00");
    await expect(page.getByLabel("Fixed time 2")).toHaveValue("18:00");
    await expect(page.getByTestId("schedule-summary")).toHaveText("At 12:00 and 18:00 when something changed, plus 23:50");

    await page.getByRole("switch", { name: "Show Thank-you line" }).click();
    await page.getByRole("button", { name: "Move Thank-you line up" }).click();
    await page.getByLabel("Intro text", { exact: true }).fill("Karibu wote!");
    await expect(page.getByTestId("intro-text-count")).toHaveText("12/1000");
    await expect(page.getByTestId("totals-preview")).toContainText("Karibu wote!");
    await expect(page.getByTestId("totals-preview")).toContainText("🙏 Thank you @Kamau!");

    await page.getByLabel("Church WhatsApp group").selectOption({ label: "Kawangware Church" });
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("WhatsApp post settings saved.")).toBeVisible();
    expect(state.church.scheduleKind).toBe("fixed_times");
    expect(state.church.fixedTimes).toEqual(["12:00", "18:00"]);
    expect(state.church.introText).toBe("Karibu wote!");
    expect(state.church.churchWhatsappGroupId).toBe("120363001@g.us");
    const keys = state.church.layout.map((b) => b.block);
    expect(keys.indexOf("thank_you")).toBeLessThan(keys.indexOf("given_earlier_days"));

    await page.reload();
    await expect(page.getByTestId("schedule-summary")).toHaveText("At 12:00 and 18:00 when something changed, plus 23:50", { timeout: 30_000 });
    await expect(page.getByLabel("Church WhatsApp group")).toHaveValue("120363001@g.us");
  });

  test("a refused interval is caught before sending", async ({ page }) => {
    const state = await fakeWhatsAppPosts(page, { persona: "admin" });
    await page.goto("/admin/whatsapp-posts");
    await page.getByLabel("Window end").fill("07:00", { timeout: 30_000 });
    await expect(page.getByText("The window must start before it ends.")).toBeVisible();
    await expect(page.getByText("Fix the settings to see the preview.")).toBeVisible();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Fix the highlighted settings first.")).toBeVisible();
    expect(state.calls.some((c) => c.op === "UpdateWhatsappPostSettings")).toBe(false);
  });

  test("the gateway being down is explained, with a retry", async ({ page }) => {
    await fakeWhatsAppPosts(page, { persona: "admin", groupsFailures: 1 });
    await page.goto("/admin/whatsapp-posts");
    await expect(page.getByText(/The WhatsApp gateway did not answer/)).toBeVisible({ timeout: 30_000 });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByLabel("Church WhatsApp group").locator("option", { hasText: "Building Committee" })).toHaveCount(1);
    await expect(page.getByText(/The WhatsApp gateway did not answer/)).toHaveCount(0);
  });

  test("the church switches save one at a time and survive a reload (ADR-0023 US-4)", async ({ page }) => {
    const state = await fakeWhatsAppPosts(page, { persona: "admin" });
    await page.goto("/admin/whatsapp-posts");
    const card = page.getByTestId("church-posting");
    const gift = card.getByRole("switch", { name: "Post the totals when a gift arrives" });
    await expect(gift).toHaveAttribute("aria-checked", "false", { timeout: 30_000 });
    await gift.click();
    await expect(gift).toHaveAttribute("aria-checked", "true");
    const sent = state.calls.filter((c) => c.op === "UpdateWhatsappPostingSettings").map((c) => c.variables.input);
    expect(sent).toEqual([{ giftTriggerEnabled: true }]);

    await page.reload();
    await expect(card.getByRole("switch", { name: "Post the totals when a gift arrives" })).toHaveAttribute("aria-checked", "true", { timeout: 30_000 });
    await expect(card.getByRole("switch", { name: "Long list" })).toHaveAttribute("aria-checked", "false");
    await expect(card.getByRole("switch", { name: "Daily totals" })).toHaveAttribute("aria-checked", "true");
    await expect(card).toContainText("The long list never tags.");
  });

  test("a campaign switch says what will happen and survives a reload (ADR-0023 US-5, US-7)", async ({ page }) => {
    const state = await fakeWhatsAppPosts(page, { persona: "admin" });
    await page.goto(CAMPAIGN_TAB);
    const card = page.getByTestId("campaign-posting");
    await expect(card.getByTestId("posting-totals-status")).toContainText("On — next post", { timeout: 30_000 });
    await expect(card.getByTestId("posting-list-status")).toHaveText("The long list is off for the whole church");
    await expect(card.getByRole("switch", { name: "Long list" })).toBeEnabled();  // on for the campaign: can be switched off

    await card.getByRole("switch", { name: "Daily totals" }).click();
    await expect(card.getByTestId("posting-totals-status")).toHaveText("Daily totals are off for this campaign");
    expect(state.calls.filter((c) => c.op === "SetCampaignPostingSwitch").map((c) => c.variables))
      .toEqual([{ campaignId: "9", switch: "TOTALS", on: false }]);
    await expect(page.getByTestId("post-card-totals")).toContainText("Off");

    await page.reload();
    await expect(card.getByRole("switch", { name: "Daily totals" })).toHaveAttribute("aria-checked", "false", { timeout: 30_000 });
    await expect(card.getByRole("switch", { name: "Tag givers in the shout-out" })).toHaveAttribute("aria-checked", "true");
  });

  test("a member switches off being tagged in their profile (US-21)", async ({ page }) => {
    const state = await fakeWhatsAppPosts(page, { persona: "member" });
    await page.goto("/profile/notifications");
    const toggle = page.getByRole("switch", { name: "Tag me in WhatsApp group thank-yous" });
    await expect(toggle).toHaveAttribute("aria-checked", "true", { timeout: 30_000 });
    await expect(page.getByText(/@your name/)).toBeVisible();
    await toggle.click();
    await expect(page.getByText("You will no longer be tagged in WhatsApp posts.")).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(state.tagging).toBe(false);
  });

  test("a treasurer gets no link and no editor", async ({ page }) => {
    await fakeWhatsAppPosts(page, { persona: "treasurer" });
    await page.goto("/admin/whatsapp-posts");
    await expect(page.getByText("Only admins change the WhatsApp posts")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator("aside").getByRole("button", { name: "WhatsApp posts" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Save" })).toHaveCount(0);
  });
});

test.describe("WhatsApp posts — on a phone (390 px)", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("the church screen fits and every control is named", async ({ page }) => {
    const state = await fakeWhatsAppPosts(page, { persona: "admin" });
    await page.goto("/admin/whatsapp-posts");
    await expect(page.getByTestId("schedule-summary")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("totals-preview")).toContainText("Today: KES 5,000");
    expect(await noSidewaysScroll(page)).toBe(true);
    expect(await unnamedControls(page)).toEqual([]);

    await page.getByRole("button", { name: "Saturday" }).click();
    await page.getByRole("button", { name: "Sunday" }).click();
    await expect(page.getByTestId("schedule-summary")).toHaveText("Hourly 08:00–20:00 when something changed, plus 23:50, Monday to Friday");
    await page.getByRole("button", { name: "Move How to give up" }).click();
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("WhatsApp post settings saved.")).toBeVisible();
    expect(state.church.daysOfWeek).toEqual([0, 1, 2, 3, 4]);
    expect(state.church.layout.at(-1)?.block).toBe("closing");
    expect(await noSidewaysScroll(page)).toBe(true);
  });

  test("the campaign tab fits on a phone", async ({ page }) => {
    await fakeWhatsAppPosts(page, { persona: "admin" });
    await page.goto(CAMPAIGN_TAB);
    await expect(page.getByTestId("campaign-posting").getByTestId("posting-totals-status")).toContainText("On", { timeout: 30_000 });
    await expect(page.getByTestId("post-card-totals")).toBeVisible();
    expect(await noSidewaysScroll(page)).toBe(true);
    expect(await unnamedControls(page)).toEqual([]);
  });
});
