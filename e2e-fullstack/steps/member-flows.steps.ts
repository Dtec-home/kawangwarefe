/**
 * UI revamp S7: member flows (US-E8–E10, US-D*): giving on a phone,
 * receipt, Give again, notification choices on the server, a new code.
 */
import { Given, Then, When, expect } from "../support/fixtures";
import { signInThroughUi } from "../support/session";

Given("my screen is {int} px wide", async ({ page }, width: number) => {
  await page.setViewportSize({ width, height: 780 });
});

When("I open the giving page", async ({ page }) => {
  await page.goto("/contribute");
  await expect(page.getByRole("button", { name: "Review Contribution" })).toBeVisible({ timeout: 30_000 });
});

When("I choose {string} and the quick amount {string}", async ({ page }, department: string, amount: string) => {
  await page.locator("#category-0").click();
  await page.getByRole("option", { name: department, exact: true }).click();
  await page.getByRole("group", { name: "Quick amounts" }).getByRole("button", { name: amount, exact: true }).click();
  await expect(page.locator("#amount-0")).toHaveValue(amount);
});

When("I confirm and pay the M-Pesa prompt", async ({ page, backend, world }) => {
  await page.getByRole("button", { name: "Review Contribution" }).click();
  await page.getByRole("button", { name: "Confirm & Send M-Pesa Prompt" }).click();
  const phone = world.seed!.people.member.phone;
  await expect.poll(async () => (await backend.stkRequests(phone)).length, { timeout: 30_000 }).toBeGreaterThan(0);
  const answer = await backend.respondToStk(phone, "pay", true);
  expect(answer.callbackStatus).toBe(200);
});

Then("the payment is confirmed and {string} is the main action", async ({ page }, name: string) => {
  await expect(page.getByText("Payment Successful!")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("button", { name })).toBeVisible({ timeout: 30_000 });
});

Then("no internal reference is shown", async ({ page }) => {
  await expect(page.getByText("Checkout Reference")).toHaveCount(0);
  await expect(page.getByText(/ws_CO_/)).toHaveCount(0);
});

Then("I see the church receipt with Share and Download", async ({ page }) => {
  await expect(page).toHaveURL(/\/receipts\/\d{8}-\d+/);
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Download or print" })).toBeVisible();
});

Then("my last gift {string} is offered", async ({ page }, text: string) => {
  await expect(page.getByText("Your last gift")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(text)).toBeVisible();
});

Then("the form holds {string} with {int}", async ({ page }, department: string, amount: number) => {
  await expect(page.locator("#category-0")).toContainText(department);
  await expect(page.locator("#amount-0")).toHaveValue(String(amount));
});

When("I turn off {string} in my notification choices and save", async ({ page }, channel: string) => {
  await page.goto("/profile/notifications");
  const toggle = page.getByRole("switch", { name: channel });
  await expect(toggle).toBeChecked({ timeout: 30_000 });
  await toggle.click();
  await page.getByRole("button", { name: "Save preferences" }).click();
});

When("I sign in again on another phone", async ({ page, backend, world }) => {
  // Another phone: nothing kept in this browser.
  await page.context().clearCookies();
  await page.evaluate(() => window.localStorage.clear());
  await signInThroughUi(page, backend, world.seed!.people.member.phone);
});

Then("{string} is still off in my notification choices", async ({ page }, channel: string) => {
  await page.goto("/profile/notifications");
  await expect(page.getByTestId("notifications-on-account")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("switch", { name: channel })).not.toBeChecked();
});

When("the member asks for a sign-in code", async ({ page, world }) => {
  await page.goto("/login");
  const local = world.seed!.people.member.phone.replace(/^254/, "");
  const send = page.getByRole("button", { name: "Send Verification Code" });
  // A production build paints before React is ready: retry until it responds.
  await expect(async () => {
    if (/verify-otp/.test(page.url())) return;
    await page.locator("#phoneNumber").fill(local);
    await send.click({ timeout: 5_000 });
    await page.waitForURL(/verify-otp/, { timeout: 15_000 });
  }).toPass({ timeout: 90_000 });
});

Then("the code page shows the number as {string} and offers a new code after a short wait", async ({ page }, start: string) => {
  await expect(page.getByText(new RegExp(`^\\${start}`))).toBeVisible();
  await expect(page.getByRole("button", { name: /Send a new code in 0:\d\d/ })).toBeDisabled();
  await expect(page.getByLabel("Digit 1 of 6")).toHaveAttribute("autocomplete", "one-time-code");
});
