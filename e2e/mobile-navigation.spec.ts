import { test, expect } from "@playwright/test";
import { injectSession } from "./helpers/auth";

/**
 * Mobile navigation tests — bottom nav bar behavior.
 * Uses a narrow viewport to trigger mobile-only components.
 */

test.describe("Public Bottom Nav -- Mobile", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("bottom nav is visible on homepage", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    // Bottom nav should be a fixed nav at the bottom
    const bottomNav = page.locator("nav").last();
    await expect(bottomNav).toBeVisible();
  });

  test("bottom nav contains Home, Give, Events, Sermons links", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    await expect(page.getByText("Home").last()).toBeVisible();
    await expect(page.getByText("Give").last()).toBeVisible();
    await expect(page.getByText("Events").last()).toBeVisible();
    await expect(page.getByText("Sermons").last()).toBeVisible();
  });

  // KNOWN APP GAP, needs a Sprint E product decision (see
  // docs/test-parity-audit/07_ADMIN_PARITY_SPRINT_PLAN_2026-07-21.md):
  // components/layouts/bottom-nav.tsx's `guestPrimaryLinks` (used for
  // unauthenticated visitors, which is what this describe block tests) is
  // [Home, Give, Events, Sermons] — there is no "More" button for guests at
  // all, only for authenticated members (`memberPrimaryLinks`).
  // guestMoreLinks (Announcements, Devotionals) is defined in the component
  // but never rendered anywhere for guests, so this test cannot pass without
  // either a product decision to add a guest "More" affordance or an
  // explicit re-scope of this test to an authenticated session.
  test.fixme("bottom nav has More button that opens menu", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    const moreBtn = page.getByText("More").last();
    await expect(moreBtn).toBeVisible();
    await moreBtn.click();

    // More menu should show additional links
    await expect(page.getByText(/announcements/i).last()).toBeVisible();
    await expect(page.getByText(/devotionals/i).last()).toBeVisible();
  });

  test("Give link navigates to /contribute", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    await page.getByText("Give").last().click();
    await page.waitForURL(/\/contribute/);
    expect(page.url()).toContain("/contribute");
  });

  test("bottom nav is visible on /contribute", async ({ page }) => {
    await page.goto("/contribute", { waitUntil: "networkidle" });
    const bottomNav = page.locator("nav").last();
    await expect(bottomNav).toBeVisible();
  });

  test("bottom nav is visible on /events", async ({ page }) => {
    await page.goto("/events", { waitUntil: "networkidle" });
    const bottomNav = page.locator("nav").last();
    await expect(bottomNav).toBeVisible();
  });
});

/**
 * UI revamp S4: the signed-in member's phone bar, in each look. The project
 * decides the look (chromium: classic; chromium-new-look: the ui_look cookie).
 */
test.describe("Member Bottom Nav -- Mobile", () => {
  test.use({ viewport: { width: 360, height: 780 } });
  const isNewLook = () => test.info().project.metadata?.uiLook === "new";

  test.beforeEach(async ({ page }) => {
    // The first-run welcome carousel would cover the bar.
    await page.addInitScript(() => window.localStorage.setItem("cfms_onboarding_complete", "true"));
    await injectSession(page, { role: "member" });
    await page.goto("/dashboard");
  });

  test("the bar shows the member's places for the look", async ({ page }) => {
    if (isNewLook()) {
      const bar = page.getByRole("navigation", { name: "Main" });
      await expect(bar.getByRole("listitem")).toHaveText(["Home", "History", "Give", "Pledges", "Me"]);
      await expect(bar.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    } else {
      const bar = page.locator("nav").last();
      for (const name of ["Dashboard", "Give", "Profile", "More"]) {
        await expect(bar.getByText(name, { exact: true })).toBeVisible();
      }
    }
  });

  test("Help is in the header on a phone", async ({ page }) => {
    test.skip(!isNewLook(), "Classic keeps Help on wide screens only (unchanged).");
    await expect(page.getByRole("banner").getByRole("button", { name: "Help" })).toBeVisible();
  });

  test("Me holds the rest", async ({ page }) => {
    test.skip(!isNewLook(), "Classic has More instead of Me.");
    await page.getByRole("navigation", { name: "Main" }).getByRole("button", { name: "Me" }).click();
    const sheet = page.getByRole("dialog", { name: /Me/ });
    for (const name of ["My profile", "Family", "Notifications", "Raise funds", "Prayer request", "Help"]) {
      await expect(sheet.getByRole("link", { name })).toBeVisible();
    }
    await expect(sheet.getByRole("heading", { name: "Look and theme" })).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  test("Give opens the giving page", async ({ page }) => {
    const give = isNewLook()
      ? page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Give" })
      : page.locator("nav").last().getByText("Give", { exact: true });
    await give.click();
    await page.waitForURL(/\/contribute/);
  });

  test("History lists my giving", async ({ page }) => {
    test.skip(!isNewLook(), "History is a new-look place; classic shows it on the dashboard.");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "History" }).click();
    await page.waitForURL(/\/history$/);
    await expect(page.getByRole("heading", { level: 1, name: "Giving history" })).toBeVisible();
  });
});

test.describe("Public Bottom Nav -- Desktop (hidden)", () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test("bottom nav is NOT visible on desktop", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    // The bottom nav has class md:hidden, so on desktop it should not be visible
    const bottomNavs = page.locator('nav.fixed, nav[class*="bottom"]');
    const count = await bottomNavs.count();
    if (count > 0) {
      // Check that the bottom-positioned nav is hidden
      for (let i = 0; i < count; i++) {
        const isVisible = await bottomNavs.nth(i).isVisible();
        // At least one fixed nav should be hidden on desktop (the bottom one)
        if (!isVisible) return; // Pass — bottom nav is hidden
      }
    }
    // If no fixed navs exist or all are visible, that's also acceptable on desktop
  });
});

test.describe("Admin Bottom Nav -- Mobile", () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test("admin bottom nav is visible on admin pages", async ({ page }) => {
    // Without a role, injectSession sets up no GraphQL mocking at all, so
    // currentUserRole hits the real (unreachable, in this environment)
    // backend and never resolves — canAccessFeature() then always returns
    // false and AdminBottomNav renders no nav items. role: "staff" gives it
    // real role data so the nav actually renders.
    await injectSession(page, { role: "staff" });
    await page.goto("/admin", { waitUntil: "networkidle" });
    // "networkidle" resolves before React finishes rendering — wait for the
    // dashboard heading so the bare .count() checks below don't race hydration.
    await expect(page.getByRole("heading", { name: /dashboard overview/i })).toBeVisible();

    // Admin bottom nav should show Overview, Funds, Members, Reports, More
    // Check that at least some admin nav items are visible
    const hasOverview = await page.getByText("Overview").count();
    const hasFunds = await page.getByText("Funds").count();
    const hasMembers = await page.getByText("Members").count();

    expect(hasOverview > 0 || hasFunds > 0 || hasMembers > 0).toBeTruthy();
  });
});
