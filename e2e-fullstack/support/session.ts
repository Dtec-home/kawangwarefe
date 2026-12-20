/**
 * Signing in through the real login screens: phone → SMS code → verify.
 */

import { Page, expect } from "@playwright/test";
import { Backend } from "./backend";
import { projectLook, setLook } from "./look";

export async function signInThroughUi(page: Page, backend: Backend, phone: string) {
  const before = await backend.lastSmsId();
  await page.goto("/login");
  // A production build paints before React is ready; a click or a keystroke
  // made too early is lost. Retry each step until the page responds.
  const send = page.getByRole("button", { name: "Send Verification Code" });
  await expect(async () => {
    if (/verify-otp/.test(page.url())) return; // an earlier try got through
    if (!/\/login/.test(page.url())) {
      // Someone is still signed in, so /login sent us on: sign them out
      // (keeping the other settings this browser holds) and come back.
      await page.evaluate(() => {
        for (const key of ["access_token", "refresh_token", "user"]) localStorage.removeItem(key);
        document.cookie = "has_session=; path=/; max-age=0; SameSite=Lax";
      });
      await page.goto("/login");
    }
    await page.locator("#phoneNumber").fill(phone.replace(/^254/, ""));
    await send.click({ timeout: 5_000 });
    await page.waitForURL(/verify-otp/, { timeout: 15_000 });
  }).toPass({ timeout: 90_000 });
  const code = await backend.latestCode(phone, before);
  const boxes = page.locator('input[inputmode="numeric"][maxlength="1"]');
  // The first box takes focus once the page is ready to accept the code.
  await expect(boxes.first()).toBeFocused({ timeout: 30_000 }).catch(() => undefined);
  await expect(async () => {
    if (!/verify-otp/.test(page.url())) return; // signed in
    // Type the code only into empty boxes: full boxes mean a sign-in is on its way.
    if ((await boxes.first().inputValue({ timeout: 2_000 }).catch(() => "x")) === "") {
      for (let i = 0; i < 6; i++) await boxes.nth(i).fill(code[i]);
      // The page signs in by itself on the sixth digit; click only if still needed.
      const verify = page.getByRole("button", { name: "Verify & Login" });
      if (await verify.isEnabled({ timeout: 2_000 }).catch(() => false)) await verify.click({ timeout: 3_000 }).catch(() => undefined);
    }
    await expect(page).not.toHaveURL(/verify-otp|login/, { timeout: 20_000 });
  }).toPass({ timeout: 90_000 });
  // The "chromium-new" project: this person uses the new look (ADR-0028).
  if (projectLook() === "new") {
    await setLook(page, "new");
    await page.reload();
  }
}
