/**
 * UI revamp S1: the look preference (ADR-0028).
 */

import { Then, When, expect } from "../support/fixtures";
import { projectLook, setLook, type UiLook } from "../support/look";
import { signInThroughUi } from "../support/session";

async function expectDrawnIn(page: import("@playwright/test").Page, look: UiLook) {
  await expect(page.locator("html")).toHaveAttribute("data-ui-look", look, { timeout: 15_000 });
  // The page rewrites the cookie once the server has answered; an answer still
  // in flight from the page before may land first, so wait for it to settle.
  await expect
    .poll(async () => (await page.context().cookies()).find((c) => c.name === "ui_look")?.value, { timeout: 15_000 })
    .toBe(look);
}

Then("the page is drawn in this run's look", async ({ page }) => {
  await page.goto("/admin");
  await expectDrawnIn(page, projectLook());
});

Then("the server has this run's look saved for me", async ({ page }) => {
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  const backend = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:8001";
  const response = await page.request.post(`${backend}/graphql/`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { query: "{ uiLook { look chosen } }" },
  });
  const body = await response.json();
  const expected = projectLook() === "new" ? "NEW" : "CLASSIC";
  expect(body.data.uiLook.look).toBe(expected);
  // Classic runs follow the church default; new runs chose the new look.
  expect(body.data.uiLook.chosen).toBe(projectLook() === "new" ? "NEW" : null);
});

When("I choose the {word} look", async ({ page }, look: string) => {
  await setLook(page, look as UiLook);
  await page.goto("/admin");
});

Then("the page is drawn in the {word} look", async ({ page }, look: string) => {
  await expectDrawnIn(page, look as UiLook);
});

When("I sign out and sign in again as the {word}", async ({ page, backend, world }, role: string) => {
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  const person = world.seed!.people[role];
  // Signing in again must restore the look from the server, not from a cookie.
  await signInThroughUi(page, backend, person.phone);
  await page.goto("/admin");
});
