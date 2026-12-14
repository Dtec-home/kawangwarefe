/**
 * One role shape per kind of person, for the navigation tests.
 */

import type { UserRoleInfo } from "@/lib/hooks/use-user-role";

const none: UserRoleInfo = {
  isAuthenticated: true,
  isStaff: false,
  isCategoryAdmin: false,
  isGroupAdmin: false,
  isContentAdmin: false,
  canSendBulkMessage: false,
  isRecorder: false,
  canVoidReceipts: false,
  isAdmin: false,
  isTreasurer: false,
  isClerk: false,
  adminCategoryIds: [],
  adminGroupNames: [],
  adminCategories: [],
  ledDepartmentIds: [],
  writesReports: false,
};

const role = (overrides: Partial<UserRoleInfo>): UserRoleInfo => ({ ...none, ...overrides });

export const ROLE_FIXTURES: Record<string, UserRoleInfo> = {
  admin: role({ isStaff: true, isAdmin: true, canSendBulkMessage: true, canVoidReceipts: true }),
  treasurer: role({ isStaff: true, isTreasurer: true, canSendBulkMessage: true, canVoidReceipts: true }),
  pastor: role({ isStaff: true, canSendBulkMessage: true }),
  adminRecorder: role({ isStaff: true, isAdmin: true, isRecorder: true, canSendBulkMessage: true, canVoidReceipts: true }),
  departmentAdmin: role({
    isCategoryAdmin: true, canSendBulkMessage: true, adminCategoryIds: ["1"], ledDepartmentIds: ["1"],
    adminCategories: [{ id: "1", name: "Building Fund", code: "BF", description: "" }],
  }),
  scopeOnlyLeader: role({ ledDepartmentIds: ["2"] }),
  groupAdmin: role({ isGroupAdmin: true, canSendBulkMessage: true, adminGroupNames: ["Youth"] }),
  contentAdmin: role({ isContentAdmin: true }),
  recorder: role({ isRecorder: true }),
  clerk: role({ isClerk: true }),
  clerkWhoLeads: role({ isClerk: true, isCategoryAdmin: true, ledDepartmentIds: ["3"] }),
  reportWriter: role({ writesReports: true }),
  recorderAndDepartmentAdmin: role({ isRecorder: true, isCategoryAdmin: true, ledDepartmentIds: ["4"] }),
  member: role({}),
};

export const ROLE_NAMES = Object.keys(ROLE_FIXTURES);
