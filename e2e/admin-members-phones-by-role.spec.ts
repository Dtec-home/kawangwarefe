/**
 * MP-11 F.12 — on the members page a treasurer sees phone numbers read-only.
 *
 * The backend lets only an admin or a pastor change another member's numbers
 * (adminAddMemberPhone, removeMemberPhone, setPrimaryPhone and updateMember's
 * phoneNumber). Mocked GraphQL: the role comes from `currentUserRole`; any
 * phone mutation is recorded so the test fails if a treasurer can send one.
 */

import { test, expect, type Page, type Route } from "@playwright/test";
import { injectSession } from "./helpers/auth";

test.describe.configure({ timeout: 90_000 });

type Persona = "treasurer" | "admin";

const role = (persona: Persona) => ({
  __typename: "UserRoleInfo",
  isAuthenticated: true,
  isStaff: true,
  isCategoryAdmin: false,
  isGroupAdmin: false,
  isContentAdmin: false,
  canSendBulkMessage: true,
  isRecorder: false,
  canVoidReceipts: true,
  isAdmin: persona === "admin",
  isTreasurer: persona === "treasurer",
  isClerk: false,
  adminCategoryIds: [],
  ledDepartmentIds: [],
  writesReports: false,
  adminGroupNames: [],
  adminCategories: [],
});

const MEMBER = {
  __typename: "MemberType",
  id: "7",
  fullName: "Mary Wanjiku",
  firstName: "Mary",
  lastName: "Wanjiku",
  phoneNumber: "254712345678",
  memberNumber: "M007",
  email: null,
  isActive: true,
  createdAt: "2026-01-01T00:00:00Z",
  roles: [],
  groups: [],
  departmentIdentifiers: [],
};

const phone = (id: string, phoneNumber: string, isPrimary: boolean) => ({
  __typename: "MemberPhoneType",
  id,
  phoneNumber,
  label: isPrimary ? "" : "Airtel",
  isPrimary,
  verified: true,
  source: isPrimary ? "registration" : "admin",
  createdAt: "2026-01-01T00:00:00Z",
});

async function fakeMembers(page: Page, persona: Persona) {
  await injectSession(page, { role: "staff" });
  const phoneCalls: string[] = [];
  const updates: Record<string, unknown>[] = [];

  const reply = (route: Route, data: unknown) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data }) });

  await page.route(/\/graphql\/?$/, async (route, request) => {
    let query = "";
    let variables: Record<string, unknown> = {};
    try {
      const body = request.postDataJSON();
      query = body?.query ?? "";
      variables = body?.variables ?? {};
    } catch {
      return route.fallback();
    }
    if (query.includes("currentUserRole")) return reply(route, { currentUserRole: role(persona) });
    if (query.includes("isTutorialCompleted")) return reply(route, { isTutorialCompleted: true });
    if (query.includes("membersList")) {
      return reply(route, { membersList: { __typename: "MemberListType", items: [MEMBER], total: 1, hasMore: false } });
    }
    if (query.includes("memberPhones")) {
      return reply(route, { memberPhones: [phone("1", "254712345678", true), phone("2", "254733000002", false)] });
    }
    for (const op of ["adminAddMemberPhone", "removeMemberPhone", "setPrimaryPhone"]) {
      if (query.includes(`${op}(`)) {
        phoneCalls.push(op);
        return reply(route, { [op]: { __typename: "PhoneResponse", success: false, message: "Requires admin or pastor role", code: "NOT_ALLOWED", conflictMemberId: null, conflictMemberName: null, member: null, phone: null } });
      }
    }
    if (query.includes("updateMember(")) {
      updates.push(variables);
      return reply(route, { updateMember: { __typename: "MemberResponse", success: true, message: "Member updated", member: MEMBER } });
    }
    if (query.includes("possibleDuplicateMembers")) {
      return reply(route, { possibleDuplicateMembers: { __typename: "DuplicatePage", total: 0, hasMore: false, items: [] } });
    }
    if (query.includes("groupsList")) return reply(route, { groupsList: [] });
    return route.fallback();
  });

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/members");
  await expect(page.getByRole("row", { name: /Mary Wanjiku/ })).toBeVisible({ timeout: 30_000 });
  return { phoneCalls, updates };
}

async function openPhones(page: Page) {
  await page.getByRole("row", { name: /Mary Wanjiku/ }).getByRole("button", { name: "Phone numbers of Mary Wanjiku" }).click();
  const dialog = page.getByRole("dialog", { name: /Phone numbers: Mary Wanjiku/ });
  await expect(dialog.getByText("0733 000 002")).toBeVisible();
  return dialog;
}

test("a treasurer sees a member's numbers read-only (F.12)", async ({ page }) => {
  const { phoneCalls, updates } = await fakeMembers(page, "treasurer");

  const dialog = await openPhones(page);
  await expect(dialog.getByText("Only an admin or pastor can change phone numbers.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: /Remove|primary/ })).toHaveCount(0);
  await expect(dialog.getByLabel("New number")).toHaveCount(0);
  await page.keyboard.press("Escape");

  // Inline edit: the phone box is read-only and the save leaves the number alone.
  const row = page.getByRole("row", { name: /Mary Wanjiku/ });
  await row.getByTitle("Edit").click();
  // The editing row: first name, last name, phone; then Save and Cancel.
  const editing = page.locator("tr:has(input)");
  const phoneBox = editing.locator("input").nth(2);
  await expect(phoneBox).toHaveValue("254712345678");
  await expect(phoneBox).toHaveAttribute("readonly", "");
  await editing.getByRole("button").first().click();
  await expect.poll(() => updates.length).toBe(1);
  expect(updates[0]).not.toHaveProperty("phoneNumber");
  expect(phoneCalls).toEqual([]);
});

test("an admin can still change a member's numbers (F.12)", async ({ page }) => {
  await fakeMembers(page, "admin");
  const dialog = await openPhones(page);
  await expect(dialog.getByRole("button", { name: "Remove 0733 000 002" })).toBeVisible();
  await expect(dialog.getByLabel("New number")).toBeVisible();
});
