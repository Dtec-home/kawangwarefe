/**
 * S5: link the church WhatsApp number from the app, and the group picker
 * (REPORTS_STATEMENT_WHATSAPP §S5, ADR-0022).
 */

import { Given, Then, When, expect } from "../support/fixtures";
import { knownCampaign, tokenOf } from "../support/campaigns";
import { setGatewaySession } from "../support/whatsapp-session";

When("I open Admin → WhatsApp number", async ({ page }) => {
  await page.goto("/admin");
  await page.locator("aside").getByRole("button", { name: "WhatsApp number", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/settings\/whatsapp$/);
  await expect(page.getByRole("heading", { name: "WhatsApp", level: 1 })).toBeVisible();
});

Then("the church WhatsApp shows {string}", async ({ page }, label: string) => {
  await expect(page.getByTestId("whatsapp-session-state")).toHaveText(label);
});

Then(
  "the church WhatsApp shows {string} with the number {string}",
  async ({ page }, label: string, phone: string) => {
    // The page polls every 3 s while linking, so the change arrives without a reload.
    await expect(page.getByTestId("whatsapp-session-state")).toHaveText(label, { timeout: 20_000 });
    await expect(page.getByTestId("whatsapp-linked-phone")).toHaveText(phone);
    await expect(page.getByAltText("WhatsApp QR code")).toHaveCount(0);
  },
);

When("I log out the church WhatsApp", async ({ page }) => {
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Log out the church WhatsApp?");
  await dialog.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(dialog).toBeHidden();
});

Then("the WhatsApp QR code is shown", async ({ page }) => {
  await expect(page.getByTestId("whatsapp-session-state")).toHaveText("Waiting for a QR scan", { timeout: 20_000 });
  await expect(page.getByAltText("WhatsApp QR code")).toHaveAttribute("src", /^data:image\/png;base64,/);
  await expect(page.getByText("Linked devices", { exact: true })).toBeVisible();
});

When("the church phone scans the QR code and links {string}", async ({ request }, phone: string) => {
  await setGatewaySession(request, "authenticating");
  await setGatewaySession(request, "ready", phone);
});

Given("the WhatsApp gateway is switched off", async ({ request }) => {
  await setGatewaySession(request, "unreachable");
});

When(
  "I choose the department {string} and the WhatsApp group {string} in the campaign form",
  async ({ page }, department: string, group: string) => {
    const select = page.locator("#campaign-whatsapp-group");
    await expect(select).toBeDisabled(); // no department yet: the groups wait for it
    await page.locator("#campaign-department").click();
    await page.getByRole("option", { name: department, exact: true }).click();
    await expect(select.locator("option", { hasText: group })).toHaveCount(1);
    await select.selectOption({ label: group });
  },
);

Then(
  "the campaign {string} posts to the WhatsApp group {string}",
  async ({ backend, world }, title: string, groupId: string) => {
    const token = await tokenOf(backend, world, "admin");
    const result = await backend.graphql(
      `query($id: ID!) { campaign(id: $id) { whatsappGroupId } }`,
      { id: knownCampaign(world, title).id },
      token,
    );
    expect(result.data.campaign.whatsappGroupId).toBe(groupId);
  },
);
