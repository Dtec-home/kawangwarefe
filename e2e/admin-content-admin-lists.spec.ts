/**
 * MP-11 F.10w — the admin devotionals and events pages read the admin-only
 * lists (`adminDevotionals`, `adminEvents`), so drafts, inactive and past
 * items show, and the events reorder sticks after the list is fetched again.
 *
 * Mocked GraphQL: a small stateful fake answers the two admin queries and the
 * reorder mutation. The public `devotionals`/`events` queries return only what
 * a visitor would see, so the test fails if the page goes back to them.
 */

import { test, expect, type Page, type Route } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe.configure({ timeout: 90_000 });

const devotional = (id: string, title: string, isPublished: boolean) => ({
  __typename: "DevotionalType",
  id,
  title,
  content: `${title} body`,
  author: "Pastor James",
  scriptureReference: "John 3:16",
  publishDate: "2026-12-01T00:00:00Z",
  isPublished,
  isFeatured: false,
  featuredImageUrl: "",
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z",
});

const event = (id: string, title: string, eventDate: string, isActive: boolean, displayOrder: number) => ({
  __typename: "EventType",
  id,
  title,
  description: `${title} description`,
  eventDate,
  eventTime: "10:00",
  location: "Main Hall",
  registrationLink: "",
  isActive,
  featuredImageUrl: "",
  isPayable: false,
  category: null,
  purpose: null,
  suggestedAmount: null,
  displayOrder,
  requiresRegistration: false,
  registrationCount: 0,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
});

async function fakeContent(page: Page) {
  await injectSession(page, { role: "content-admin" });

  const devotionals = [devotional("1", "Published Word", true), devotional("2", "Draft Word", false)];
  let events = [
    event("10", "Upcoming Fair", "2099-05-01", true, 0),
    event("11", "Hidden Retreat", "2099-06-01", false, 1),
    event("12", "Last Year Crusade", "2020-03-01", true, 2),
  ];
  const reorders: string[][] = [];

  const reply = (route: Route, data: unknown) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });

  // Registered after injectSession, so this handler runs first.
  await page.route(/\/graphql\/?$/, async (route, request) => {
    let query = "";
    let variables: Record<string, unknown> = {};
    try {
      const body = request.postDataJSON();
      query = body?.query ?? "";
      variables = body?.variables ?? {};
    } catch {
      return route.fallback();
    }
    // The page tour would cover the list: mark it seen.
    if (query.includes("isTutorialCompleted")) return reply(route, { isTutorialCompleted: true });
    if (query.includes("adminDevotionals")) return reply(route, { adminDevotionals: devotionals });
    if (query.includes("adminEvents")) {
      return reply(route, { adminEvents: [...events].sort((a, b) => a.displayOrder - b.displayOrder) });
    }
    // What a visitor sees: published devotionals, active upcoming events.
    if (/\bdevotionals\s*\(/.test(query)) return reply(route, { devotionals: devotionals.filter((d) => d.isPublished) });
    if (/\bevents\s*\(/.test(query)) {
      return reply(route, { events: events.filter((e) => e.isActive && e.eventDate > "2026") });
    }
    if (query.includes("reorderEvents")) {
      const ids = variables.ids as string[];
      reorders.push(ids);
      events = events.map((e) => ({ ...e, displayOrder: ids.indexOf(e.id) }));
      return reply(route, { reorderEvents: { __typename: "MutationResponse", success: true, message: "Order updated" } });
    }
    if (query.includes("contributionCategories")) return reply(route, { contributionCategories: [] });
    return route.fallback();
  });

  return { reorders };
}

async function eventOrder(page: Page): Promise<string[]> {
  const labels = await page.getByRole("button", { name: /^Move ".*" up$/ }).evaluateAll((els) =>
    els.map((el) => el.getAttribute("aria-label") ?? "")
  );
  return labels.map((l) => l.replace(/^Move "(.*)" up$/, "$1"));
}

test.describe("Content admin lists (F.10w)", () => {
  test("devotionals: drafts show next to published ones", async ({ page }) => {
    await fakeContent(page);
    await page.goto("/admin/devotionals");
    await expect(page.getByText("Published Word").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Draft Word").first()).toBeVisible();
  });

  test("events: inactive and past events show, and the reorder sticks", async ({ page }) => {
    const { reorders } = await fakeContent(page);
    await page.goto("/admin/events");
    await expect(page.getByText("Upcoming Fair").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Hidden Retreat").first()).toBeVisible();
    await expect(page.getByText("Last Year Crusade").first()).toBeVisible();
    await expect(page.getByText("Inactive", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Past Event", { exact: true }).first()).toBeVisible();

    expect(await eventOrder(page)).toEqual(["Upcoming Fair", "Hidden Retreat", "Last Year Crusade"]);

    await page.getByRole("button", { name: 'Move "Last Year Crusade" up' }).click();
    await expect(page.getByText("Order updated").first()).toBeVisible();
    expect(reorders).toEqual([["10", "12", "11"]]);

    // After the refetch the server's order is shown, not just the optimistic one.
    await expect.poll(() => eventOrder(page)).toEqual(["Upcoming Fair", "Last Year Crusade", "Hidden Retreat"]);

    await page.reload();
    await expect(page.getByText("Upcoming Fair").first()).toBeVisible({ timeout: 30_000 });
    expect(await eventOrder(page)).toEqual(["Upcoming Fair", "Last Year Crusade", "Hidden Retreat"]);
  });
});
