/**
 * UI_REVAMP hotfix lane H — money actions ask first (US-E2).
 *
 * Expenses "Approve" and "Mark Paid" used to change money on one tap. Now each
 * opens a confirmation that names the amount and payee, and nothing is sent
 * until the treasurer confirms. GraphQL is mocked (same pattern as
 * admin-expense-disbursement.spec.ts); fund transfers and cash handover are
 * covered by unit tests and the full-stack transfer step.
 */

import { test, expect, Page } from "@playwright/test";
import { injectSession } from "./helpers/auth";

function roleResponse() {
  return {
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
}

function makeExpense(overrides: Record<string, unknown> = {}) {
  return {
    id: "700",
    amount: "12500.00",
    expenseDate: "2026-12-08",
    payee: "Roof contractor",
    description: null,
    paymentMethod: "cash",
    referenceNumber: null,
    status: "pending",
    category: { id: "1", name: "Building Fund" },
    purpose: null,
    recordedBy: "treasurer1",
    approvedBy: null,
    paidBy: null,
    voidReason: "",
    requestedByMe: false,
    canApprove: true,
    canMarkPaid: false,
    canDisburse: false,
    attachmentUrl: null,
    createdAt: new Date().toISOString(),
    payoutChannel: "manual",
    beneficiaryAccountNumber: "",
    beneficiaryPhoneNumber: "",
    beneficiaryBankCode: "",
    campaignId: null,
    campaignTitle: null,
    kcbDisbursement: null,
    ...overrides,
  };
}

async function mockGraphQL(page: Page, expense: ReturnType<typeof makeExpense>) {
  const sent: string[] = [];
  await page.route(/\/graphql\/?$/, async (route, request) => {
    let q = "";
    try {
      q = request.postDataJSON()?.query ?? "";
    } catch {
      /* ignore */
    }
    const respond = (body: unknown) =>
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

    if (q.includes("ApproveExpense")) {
      sent.push("approve");
      return respond({ data: { approveExpense: { success: true, message: "Expense approved", expense: null } } });
    }
    if (q.includes("MarkExpensePaid")) {
      sent.push("paid");
      return respond({ data: { markExpensePaid: { success: true, message: "Marked as paid", expense: null } } });
    }
    if (q.includes("currentUserRole")) return respond({ data: { currentUserRole: roleResponse() } });
    if (q.includes("GetExpense(")) return respond({ data: { expense } });
    if (q.includes("GetExpenses") || q.includes("expenses(")) return respond({ data: { expenses: [expense] } });
    if (q.includes("contributionCategories")) {
      return respond({ data: { contributionCategories: [{ id: "1", name: "Building Fund", code: "BUILD" }] } });
    }
    return respond({ data: null });
  });
  return sent;
}

test.describe("Expenses — money actions ask first", () => {
  test("Approve asks, names the amount and payee, and sends nothing on Cancel", async ({ page }) => {
    await injectSession(page);
    const sent = await mockGraphQL(page, makeExpense());
    await page.goto("/admin/expenses/700", { waitUntil: "networkidle" });

    await page.getByRole("button", { name: "Approve" }).first().click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Approve this expense?");
    await expect(dialog).toContainText("KES 12,500 to Roof contractor from Building Fund");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toHaveCount(0);
    expect(sent).toEqual([]);

    await page.getByRole("button", { name: "Approve" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Approve" }).click();
    await expect(page.getByText("Expense approved")).toBeVisible();
    expect(sent).toEqual(["approve"]);
  });

  test("Mark Paid asks first", async ({ page }) => {
    await injectSession(page);
    const sent = await mockGraphQL(page, makeExpense({ status: "approved", canApprove: false, canMarkPaid: true }));
    await page.goto("/admin/expenses/700", { waitUntil: "networkidle" });

    await page.getByRole("button", { name: "Mark Paid" }).first().click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toContainText("Mark this expense as paid?");
    await expect(dialog).toContainText("Only do this after the money has actually been paid");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect(sent).toEqual([]);

    await page.getByRole("button", { name: "Mark Paid" }).first().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Mark paid" }).click();
    await expect(page.getByText("Marked as paid")).toBeVisible();
    expect(sent).toEqual(["paid"]);
  });
});
