/**
 * Expense screens: list, request form, one expense, KCB payout. GraphQL is
 * mocked by one handler, so this checks the screens, not KCB or the server.
 */

import { test, expect, Page } from "@playwright/test";
import { injectSession } from "./helpers/auth";

const ROLE = {
  isAuthenticated: true,
  isStaff: true,
  isCategoryAdmin: false,
  isGroupAdmin: false,
  isContentAdmin: false,
  canSendBulkMessage: true,
  adminCategoryIds: [],
  ledDepartmentIds: [],
  isClerk: false,
  adminCategories: [],
  adminGroupNames: [],
};

const FUND = {
  id: "1", name: "Building Fund", code: "BUILD", description: "", isActive: true, routingMode: "none", fallbackIfNoGroup: false,
  audience: "all", hasAutoSplit: false, tracksMemberIdentifier: false, identifierLabel: "", identifierFormat: "", allowedGroups: [],
};

function makeExpense(overrides: Record<string, unknown> = {}) {
  return {
    id: "500",
    amount: "4321.00",
    expenseDate: "2026-07-17",
    payee: "Mocked Vendor",
    description: null,
    paymentMethod: "mpesa",
    referenceNumber: null,
    status: "approved",
    category: { id: "1", name: "Building Fund" },
    purpose: null,
    recordedBy: "treasurer1",
    approvedBy: "admin1",
    paidBy: null,
    voidReason: "",
    requestedByMe: false,
    canApprove: false,
    canMarkPaid: true,
    canDisburse: true,
    attachmentUrl: null,
    createdAt: "2026-07-17T08:00:00Z",
    payoutChannel: "mobile_money",
    beneficiaryAccountNumber: "",
    beneficiaryPhoneNumber: "254712345678",
    beneficiaryBankCode: "",
    campaignId: null,
    campaignTitle: null,
    kcbDisbursement: null,
    ...overrides,
  };
}
type MockExpense = ReturnType<typeof makeExpense>;

/** 45 expenses with names and notes long enough to push a screen sideways. */
const MANY = Array.from({ length: 45 }, (_, i) =>
  makeExpense({
    id: String(1000 + i),
    payee: `Vendor ${i + 1} Hardware and General Building Supplies Limited`,
    description: "Iron sheets, timber, nails and the lorry that brought them from Industrial Area",
    amount: "1234567.00",
    status: i < 5 ? "pending" : "approved",
  }),
);

async function mockGraphQL(page: Page, expenses: MockExpense[]) {
  const sent: { name: string; variables: Record<string, unknown> }[] = [];
  await page.route(/\/graphql\/?$/, async (route, request) => {
    const body = request.postDataJSON() ?? {};
    const q: string = body.query ?? "";
    const vars = body.variables ?? {};
    const respond = (data: unknown) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });

    if (q.includes("isTutorialCompleted")) return respond({ isTutorialCompleted: true });
    if (q.includes("currentUserRole")) return respond({ currentUserRole: ROLE });
    if (q.includes("InitiateKcbDisbursement") || q.includes("CreateExpense")) {
      const name = q.includes("CreateExpense") ? "createExpense" : "initiateKcbDisbursement";
      sent.push({ name, variables: vars });
      return respond({ [name]: { success: true, message: "Done", expense: makeExpense({ status: "pending" }) } });
    }
    if (q.includes("GetExpense(")) return respond({ expense: expenses.find((e) => e.id === vars.id) ?? null });
    if (q.includes("GetExpenses(") || q.includes("GetExpenseTotals")) {
      const matching = expenses.filter((e) => !vars.status || e.status === vars.status);
      const offset = vars.offset ?? 0;
      return respond({ expenses: matching.slice(offset, offset + (vars.limit ?? 50)) });
    }
    if (q.includes("contributionCategories")) {
      return respond({ contributionCategories: [FUND] });
    }
    if (q.includes("departmentPurposes")) return respond({ departmentPurposes: [] });
    return respond(null);
  });
  return sent;
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const next = (page: Page) => page.getByRole("button", { name: "Next", exact: true }).click();
const rows = (page: Page) => page.getByRole("list", { name: "Expenses" }).getByRole("listitem");

async function toPaymentStep(page: Page) {
  // The link shows once the app is running, so the form is ready to use.
  await page.goto("/admin/expenses");
  await page.getByRole("link", { name: "Request Expense" }).first().click();
  await page.locator("#exp-fund").click();
  await page.getByRole("option", { name: "Building Fund" }).click();
  await next(page);
  await page.locator("#exp-payee").fill("Jane Plumber");
  await page.locator("#exp-amount").fill("2500");
  await page.locator("#exp-date").fill("2026-12-30");
  await next(page);
  await expect(page.getByText("Step 3 of 4")).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await injectSession(page);
});

for (const [name, width, height] of [["small phone", 320, 568], ["phone", 390, 844], ["tablet", 768, 1024], ["laptop", 1280, 720]] as const) {
  test(`every expense screen fits a ${name} without scrolling sideways`, async ({ page }) => {
    test.slow(); // three screens
    await page.setViewportSize({ width, height });
    await mockGraphQL(page, MANY);

    await page.goto("/admin/expenses");
    await expect(rows(page)).toHaveCount(20);
    expect(await sidewaysScroll(page), "list").toBeLessThanOrEqual(1);
    await expect(rows(page).first().getByText("KES 1,234,567")).toBeInViewport();

    await page.goto("/admin/expenses/1000");
    await expect(page.getByTestId("expense-actions")).toBeVisible();
    expect(await sidewaysScroll(page), "one expense").toBeLessThanOrEqual(1);

    await toPaymentStep(page);
    expect(await sidewaysScroll(page), "form").toBeLessThanOrEqual(1);
  });
}

test.describe("Expenses list", () => {
  test("shows 20 at a time, counts each status, and keeps its place after opening one", async ({ page }) => {
    await mockGraphQL(page, MANY);
    await page.goto("/admin/expenses");
    await expect(page.getByText("Page 1 of 3")).toBeVisible();
    await expect(page.getByRole("button", { name: "Requested (5)" })).toBeVisible();
    await expect(page.getByTestId("expenses-total")).toHaveText("KES 49,382,680"); // 40 approved, all pages

    await next(page);
    await expect(page.getByText("Page 2 of 3")).toBeVisible();
    await next(page);
    await expect(rows(page)).toHaveCount(5);
    await rows(page).first().getByRole("link").click();
    await expect(page).toHaveURL(/\/admin\/expenses\/1040$/);
    await page.goBack();
    await expect(page.getByText("Page 3 of 3")).toBeVisible();

    await page.getByRole("button", { name: "Requested (5)" }).click();
    await expect(rows(page)).toHaveCount(5);
    await expect(page).toHaveURL(/\?status=pending$/);
  });
});

test.describe("Expense request form", () => {
  test("goes a step at a time and sends the mobile number KCB needs", async ({ page }) => {
    const sent = await mockGraphQL(page, [makeExpense()]);
    await toPaymentStep(page);
    await expect(page.locator("#exp-payout-channel")).toContainText(/manual/i);
    await expect(page.locator("#exp-beneficiary-phone")).toHaveCount(0);

    await page.locator("#exp-payout-channel").click();
    await page.getByRole("option", { name: /mobile money/i }).click();
    await page.locator("#exp-beneficiary-phone").fill("0712");
    await next(page);
    await expect(page.locator("#exp-beneficiary-phone-error")).toBeVisible();
    await page.locator("#exp-beneficiary-phone").fill("0712 345 678");
    await next(page);

    await expect(page.getByText("KCB to mobile 254712345678")).toBeVisible();
    expect(sent).toEqual([]);
    await page.getByRole("button", { name: "Submit Request" }).click();
    await expect(page).toHaveURL(/\/admin\/expenses\/500$/);
    expect(sent).toHaveLength(1);
    expect(sent[0].variables).toMatchObject({
      categoryId: "1", amount: "2500.00", payee: "Jane Plumber", payoutChannel: "mobile_money", beneficiaryPhoneNumber: "254712345678",
    });
  });

  test("the browser's Back button goes back a step and keeps what was typed", async ({ page }) => {
    await mockGraphQL(page, []);
    await toPaymentStep(page);
    await page.goBack();
    await expect(page.locator("#exp-payee")).toHaveValue("Jane Plumber");
  });

  test("a double-click on Next does not send the form", async ({ page }) => {
    const sent = await mockGraphQL(page, []);
    await toPaymentStep(page);
    await page.getByRole("button", { name: "Next", exact: true }).dblclick();
    await expect(page.getByText("Step 4 of 4")).toBeVisible();
    await page.waitForTimeout(300);
    expect(sent).toEqual([]);
  });

  test("a bank transfer asks for the account, not a phone", async ({ page }) => {
    await mockGraphQL(page, []);
    await toPaymentStep(page);
    await page.locator("#exp-payout-channel").click();
    await page.getByRole("option", { name: /bank transfer/i }).click();
    await expect(page.locator("#exp-beneficiary-account")).toBeVisible();
    await expect(page.locator("#exp-beneficiary-bank-code")).toBeVisible();
    await expect(page.locator("#exp-beneficiary-phone")).toHaveCount(0);
  });
});

test.describe("Disburse via KCB", () => {
  test("is not offered when the server says no", async ({ page }) => {
    await mockGraphQL(page, [makeExpense({ canDisburse: false })]);
    await page.goto("/admin/expenses/500");
    await expect(page.getByText("Mocked Vendor")).toBeVisible();
    await expect(page.getByRole("button", { name: /disburse via kcb/i })).toHaveCount(0);
  });

  test("shows the details first; Cancel sends nothing, Confirm sends once", async ({ page }) => {
    const sent = await mockGraphQL(page, [makeExpense()]);
    await page.goto("/admin/expenses/500");
    await page.getByRole("button", { name: /disburse via kcb/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("KES 4,321")).toBeVisible();
    await expect(dialog.getByText("254712345678")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent).toEqual([]);

    await page.getByRole("button", { name: /disburse via kcb/i }).click();
    await dialog.getByRole("button", { name: /confirm & disburse/i }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent.map((s) => s.name)).toEqual(["initiateKcbDisbursement"]);
  });

  test("shows why KCB refused the last attempt", async ({ page }) => {
    await mockGraphQL(page, [
      makeExpense({
        kcbDisbursement: {
          id: "9", status: "failed", kcbTransactionId: "", resultDesc: "Transaction failed due to limit rule",
          amount: "4321.00", createdAt: null, completedAt: null,
        },
      }),
    ]);
    await page.goto("/admin/expenses/500");
    await expect(page.getByText("Transaction failed due to limit rule")).toBeVisible();
  });
});
