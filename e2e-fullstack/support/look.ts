/**
 * The two looks in the full-stack suite (ADR-0028). The "chromium-new" project
 * runs every scenario again with the new look switched on for whoever signs in.
 */

import { Page, expect, test } from "@playwright/test";

export type UiLook = "classic" | "new";

/** The look the running Playwright project asks for (classic when unset). */
export function projectLook(): UiLook {
  const look = test.info().project.metadata?.uiLook;
  return look === "new" ? "new" : "classic";
}

/**
 * Choose a look for the signed-in person: saved on the server through the real
 * `setUiLook` mutation, and in the `ui_look` cookie for the next first paint.
 */
export async function setLook(page: Page, look: UiLook) {
  const token = await page.evaluate(() => localStorage.getItem("access_token"));
  expect(token, "setLook needs a signed-in page").toBeTruthy();
  const backend = process.env.E2E_BACKEND_URL ?? "http://127.0.0.1:8001";
  const response = await page.request.post(`${backend}/graphql/`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    data: {
      query: "mutation SetUiLook($look: UiLook!) { setUiLook(look: $look) { look chosen } }",
      variables: { look: look === "new" ? "NEW" : "CLASSIC" },
    },
  });
  const body = await response.json();
  expect(body.errors, JSON.stringify(body.errors)).toBeUndefined();
  expect(body.data.setUiLook.look).toBe(look === "new" ? "NEW" : "CLASSIC");
  // Host-only, like the cookie the page itself writes, so there is never a second one.
  const origin = new URL(page.url()).origin;
  await page.context().addCookies([{ name: "ui_look", value: look, url: `${origin}/`, sameSite: "Lax" }]);
}
