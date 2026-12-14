/**
 * UI_REVAMP hotfix lane H — slow M-Pesa confirmation on the contribute page.
 * The fake Safaricom leaves the prompt pending until the scenario answers it.
 */

import { When, Then, expect } from "../support/fixtures";

When(
  "a visitor gives KES {int} to {string} from the contribute page with the phone {string}",
  async ({ page }, amount: number, department: string, phone: string) => {
    await page.goto("/contribute");
    await page.locator("#category-0").click();
    await page.getByRole("option", { name: department, exact: true }).click();
    await page.locator("#amount-0").fill(String(amount));
    // Typed key by key: the field drops the leading 0 as it goes.
    await page.locator("#phoneNumber").pressSequentially(phone);
    await page.getByRole("button", { name: "Review Contribution" }).click();
    await page.getByRole("button", { name: "Confirm & Send M-Pesa Prompt" }).click();
    await expect(page.getByText("Waiting for M-Pesa")).toBeVisible({ timeout: 30_000 });
  },
);

Then("an M-Pesa prompt went to {string}", async ({ backend }, phone: string) => {
  await expect
    .poll(async () => (await backend.stkRequests(phone)).length, { message: `no prompt to ${phone}` })
    .toBe(1);
});

When("a minute passes without an answer to the prompt", async ({ page }) => {
  // The page polls fast for 60 s, then switches to "Still confirming".
  await expect(page.getByText(/Still confirming/)).toBeVisible({ timeout: 90_000 });
});

Then(
  "the giving page says {string} and hides the giving form",
  async ({ page }, text: string) => {
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByRole("button", { name: "Review Contribution" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Check again" })).toBeVisible();
  },
);

When("the visitor finally pays the prompt on {string}", async ({ backend, world }, phone: string) => {
  world.smsMark = await backend.lastSmsId();
  const answer = await backend.respondToStk(phone, "pay", true);
  expect(answer.callbackStatus).toBe(200);
});

Then("the giving page confirms the payment by itself", async ({ page }) => {
  // Slow checks run every 10 s; then the page goes to the confirmation.
  await expect(page.getByText("Payment Successful!")).toBeVisible({ timeout: 45_000 });
});

Then("only one M-Pesa prompt went to {string}", async ({ backend }, phone: string) => {
  expect((await backend.stkRequests(phone)).length).toBe(1);
});
