/**
 * Parents giving for their children, full stack (FAMILY_GIVING S4/S5 and K1–K3,
 * ADR-0026/0027): the children's code switch, "-KIDS" on Pay Bill, the
 * contributions chip and re-split, the desk's chosen split, USSD "One child",
 * and a campaign's children's day crediting the children.
 */

import { randomUUID } from "node:crypto";
import { Given, Then, When, expect } from "../support/fixtures";
import type { World } from "../support/fixtures";
import type { Backend } from "../support/backend";
import { campaignThroughApi } from "../support/campaigns";
import { dismissTours, pickOption, ussdPost } from "../support/desk";

const CATEGORY = "kids.categoryId";
const PURPOSE = "kids.purposeId";

async function adminToken(backend: Backend, world: World) {
  return backend.tokenFor(world.seed!.people.admin.phone);
}

/** The member's completed lines on the children's purpose: who each is for, and who paid. */
async function childLines(backend: Backend, world: World) {
  const result = await backend.graphql(
    `query($p: String!) { myContributions(phoneNumber: $p, limit: 50) {
       amount status purposeName member { firstName } paidBy { id } } }`,
    { p: world.seed!.people.member.phone },
    await adminToken(backend, world),
  );
  return (result.data?.myContributions ?? []) as {
    amount: string;
    status: string;
    purposeName: string | null;
    member: { firstName: string };
    paidBy: { id: string } | null;
  }[];
}

/** "Baraka:150,Neema:150": completed T-shirts lines paid by the member, by child. */
async function paidFor(backend: Backend, world: World): Promise<string> {
  const memberId = String(world.seed!.people.member.memberId);
  const lines = (await childLines(backend, world)).filter(
    (l) => l.status === "completed" && l.paidBy?.id === memberId,
  );
  return lines
    .map((l) => `${l.member.firstName}:${Math.round(Number(l.amount))}`)
    .sort()
    .join(",");
}

Given(
  "the {string} department with code {string} has the purpose {string} with code {string}",
  async ({ backend, world }, name: string, code: string, purpose: string, purposeCode: string) => {
    const token = await adminToken(backend, world);
    const cat = await backend.graphql(
      `mutation($n: String!, $c: String!) { createCategory(name: $n, code: $c, routingMode: "REQUIRES_PURPOSE") {
         success message category { id } } }`,
      { n: name, c: code },
      token,
    );
    expect(cat.data.createCategory.success, cat.data.createCategory.message).toBe(true);
    world.values[CATEGORY] = cat.data.createCategory.category.id;
    const made = await backend.graphql(
      `mutation($c: ID!, $n: String!, $code: String!) { createDepartmentPurpose(categoryId: $c, name: $n, code: $code) {
         success message purpose { id } } }`,
      { c: world.values[CATEGORY], n: purpose, code: purposeCode },
      token,
    );
    expect(made.data.createDepartmentPurpose.success, made.data.createDepartmentPurpose.message).toBe(true);
    world.values[PURPOSE] = made.data.createDepartmentPurpose.purpose.id;
  },
);

Given(
  "the member has the children {string} born {int} and {string} born {int}",
  async ({ backend, world }, first: string, firstYear: number, second: string, secondYear: number) => {
    const token = await backend.tokenFor(world.seed!.people.member.phone);
    const lastName = world.seed!.people.member.name.split(" ").slice(-1)[0];
    for (const [name, year] of [[first, firstYear], [second, secondYear]] as const) {
      const added = await backend.graphql(
        `mutation($f: String!, $l: String!, $d: String) { addChild(firstName: $f, lastName: $l, dateOfBirth: $d) {
           success message } }`,
        { f: name, l: lastName, d: `${year}-06-01` },
        token,
      );
      expect(added.data.addChild.success, added.data.addChild.message).toBe(true);
    }
  },
);

async function setKidsCode(backend: Backend, world: World, target: string, id: string) {
  const result = await backend.graphql(
    `mutation($t: KidsCodeTarget!, $id: ID!) { setKidsCode(target: $t, id: $id, on: true) { success message } }`,
    { t: target, id },
    await adminToken(backend, world),
  );
  expect(result.data.setKidsCode.success, result.data.setKidsCode.message).toBe(true);
}

Given(
  "the purpose {string} in {string} has the children's code on",
  async ({ backend, world }, _purpose: string, _dept: string) => {
    await setKidsCode(backend, world, "PURPOSE", String(world.values[PURPOSE]));
  },
);

When(
  "I switch on the children's code for {string} in {string}",
  async ({ page, backend, world }, purpose: string, _department: string) => {
    await dismissTours(backend, page, ["admin_category_purposes_v1"]);
    await page.goto(`/admin/categories/${world.values[CATEGORY]}/purposes`);
    const toggle = page.getByRole("switch", { name: `Children's code: ${purpose}` });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.locator("[data-sonner-toast]").filter({ hasText: "parents can give for their children" }).first())
      .toBeVisible();
    await expect(toggle).toBeChecked();
  },
);

Then("the purposes page shows the children's code {string}", async ({ page }, code: string) => {
  await expect(page.getByTestId("kids-code-value").filter({ hasText: code }).first()).toBeVisible();
});

Given(
  "an approved campaign {string} in the {string} department with Pay Bill code {string}",
  async ({ backend, world }, title: string, department: string, code: string) => {
    const campaign = await campaignThroughApi(backend, world, { title, code, department, stage: "approved" });
    world.values["kids.campaignId"] = campaign.id;
  },
);

When("I switch on the campaign's children's code", async ({ page, backend, world }) => {
  await page.goto(`/admin/campaigns/${world.values["kids.campaignId"]}`);
  const toggle = page.getByRole("switch", { name: /^Children's code: / });
  await expect(toggle).toBeVisible({ timeout: 15_000 });
  await toggle.click();
  await expect(page.locator("[data-sonner-toast]").filter({ hasText: "parents can give for their children" }).first())
    .toBeVisible();
  await expect(toggle).toBeChecked();
});

Then("the campaign shows the children's code {string}", async ({ page }, code: string) => {
  await expect(page.getByTestId("kids-code-campaign").getByTestId("kids-code-value")).toHaveText(code);
});

Then(
  "the campaign's WhatsApp list names the children with {int} each and not the member",
  async ({ backend, world }, amount: number) => {
    const lastInitial = world.seed!.people.member.name.split(" ").slice(-1)[0][0];
    const text = async () => {
      const result = await backend.graphql(
        `query($c: ID!) { whatsappContributorList(campaignId: $c) { text } }`,
        { c: world.values["kids.campaignId"] },
        await adminToken(backend, world),
      );
      return String(result.data?.whatsappContributorList?.text ?? "");
    };
    await expect.poll(text, { timeout: 15_000 }).toContain(`Baraka ${lastInitial}.`);
    const list = await text();
    expect(list).toContain(`Neema ${lastInitial}.`);
    expect(list).toContain(amount.toLocaleString("en-KE"));
    expect(list).not.toContain(world.seed!.people.member.name);
  },
);

When("the member pays {int} by Pay Bill to {string}", async ({ backend, world }, amount: number, account: string) => {
  await backend.paybill(world.seed!.people.member.phone, String(amount), account, "MEMBER");
});

Then("the member's children each have {int} paid by the member", async ({ backend, world }, amount: number) => {
  await expect.poll(() => paidFor(backend, world), { timeout: 15_000 }).toBe(`Baraka:${amount},Neema:${amount}`);
});

Then("a payment shows {string} the member", async ({ page, world }, text: string) => {
  const chip = page.getByTestId("for-children-chip").filter({ visible: true }).first();
  await expect(chip).toContainText(`${text} ${world.seed!.people.member.name}`);
});

When("I re-split that payment back to the giver because {string}", async ({ page }, reason: string) => {
  await page.getByRole("button", { name: "Re-split…" }).filter({ visible: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "Change the split" });
  await dialog.getByLabel("For the giver").click();
  await dialog.getByLabel("Reason").fill(reason);
  await dialog.getByRole("button", { name: "Save split" }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
});

Then("the member has their own line of {int} for {string}", async ({ backend, world }, amount: number, purpose: string) => {
  const own = async () => {
    const lines = await childLines(backend, world);
    return lines
      .filter((l) => l.status === "completed" && l.purposeName === purpose)
      .map((l) => `${l.paidBy ? "child" : "own"}:${Math.round(Number(l.amount))}`)
      .join(",");
  };
  await expect.poll(own, { timeout: 15_000 }).toBe(`own:${amount}`);
});

When(
  "the treasurer records {int} cash from the member for {string} in {string} with Baraka {int} and Neema {int}",
  async ({ page, world }, amount: number, purpose: string, department: string, baraka: number, neema: number) => {
    await page.goto("/record");
    await expect(page.getByRole("form", { name: "Record a gift" })).toBeVisible();
    await page.locator("#phone").fill(`0${world.seed!.people.member.phone.slice(3)}`);
    await page.getByRole("button", { name: "Search" }).click();
    await pickOption(page, "category-0", new RegExp(department));
    await pickOption(page, "purpose-0", new RegExp(purpose));
    await page.locator("#amount-0").fill(String(amount));
    const panel = page.getByTestId("child-split-panel");
    await expect(panel).toBeVisible();
    await panel.getByLabel("Choose amounts").click();
    const lastName = world.seed!.people.member.name.split(" ").slice(-1)[0];
    await panel.getByLabel(`Baraka ${lastName}`).fill(String(baraka));
    await panel.getByLabel(`Neema ${lastName}`).fill(String(neema));
    await page.getByRole("radio", { name: "Cash" }).click();
    await page.getByRole("button", { name: /Review & save/ }).click();
    const sheet = page.getByRole("dialog", { name: "Confirm gift" });
    await sheet.getByRole("button", { name: "Confirm & issue receipt" }).click();
    await expect(page.getByTestId("record-success")).toBeVisible({ timeout: 15_000 });
  },
);

Then(
  "Baraka has {int} and Neema has {int} paid by the member",
  async ({ backend, world }, baraka: number, neema: number) => {
    await expect.poll(() => paidFor(backend, world), { timeout: 15_000 }).toBe(`Baraka:${baraka},Neema:${neema}`);
  },
);

Then("Neema has {int} and Baraka has nothing paid by the member", async ({ backend, world }, neema: number) => {
  await expect.poll(() => paidFor(backend, world), { timeout: 15_000 }).toBe(`Neema:${neema}`);
});

/** The number in front of `label` on a USSD menu ("3. Kids" → "3"). */
function optionFor(text: string, label: string): string {
  const line = text.split("\n").find((l) => new RegExp(`^\\d+\\. ${label}$`).test(l.trim()));
  expect(line, `"${label}" on:\n${text}`).toBeTruthy();
  return line!.trim().split(".")[0];
}

When(
  "the member dials USSD and gives {int} to {string} in {string} for one child, {string}",
  async ({ request, world }, amount: number, purpose: string, department: string, child: string) => {
    const phone = world.seed!.people.member.phone;
    const session = `e2e-${randomUUID()}`;
    const menu = await ussdPost(request, session, phone, "1");
    const dept = optionFor(menu.text, department);
    const purposes = await ussdPost(request, session, phone, `1*${dept}`);
    const pick = `1*${dept}*${optionFor(purposes.text, purpose)}`;
    const giveFor = await ussdPost(request, session, phone, pick);
    expect(giveFor.text).toContain("1. All my children (Baraka, Neema)");
    const children = await ussdPost(request, session, phone, `${pick}*2`);
    const one = `${pick}*2*${optionFor(children.text, child)}`;
    const confirm = await ussdPost(request, session, phone, `${one}*${amount}`);
    expect(confirm.text).toContain(`for ${child}`);
    const sent = await ussdPost(request, session, phone, `${one}*${amount}*1`);
    expect(sent.responseType).toBe("END");
    expect(sent.text).toContain("Payment request sent");
  },
);

When("the member approves the M-Pesa prompt", async ({ backend, world }) => {
  await backend.respondToStk(world.seed!.people.member.phone, "pay");
});
