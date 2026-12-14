/**
 * Who may open which admin feature: pure functions over the role the server
 * returned (`currentUserRole`). `useUserRole` and the navigation registry both
 * use these, so the sidebar, bottom bars and (later) the command palette can
 * never disagree. Server-side checks remain authoritative.
 */

import type { AdminFeature, UserRoleInfo } from "@/lib/hooks/use-user-role";

export function canAccessFeatureFor(roleInfo: UserRoleInfo | undefined | null, feature: AdminFeature): boolean {
  if (!roleInfo) return false;

  // F3: merging two people's records is for an admin or a treasurer only
  // (the backend refuses everyone else; a pastor is staff but may not).
  if (feature === "member-merge") return !!(roleInfo.isAdmin || roleInfo.isTreasurer);
  // ADR-0026: linking parents and children for others, and the family list import.
  if (feature === "family-links") return !!(roleInfo.isAdmin || roleInfo.isTreasurer);

  // Full staff can access everything (incl. expenses — treasurer/admin are
  // staff, and the recorder workspace — RR-9)
  if (roleInfo.isStaff) return true;

  // Yearly department reports (DR-6): staff (above), department leaders,
  // named report writers (ADR-0024) and the clerk (R4, read-only). The server decides what each one may
  // do with a report.
  if (feature === "department-reports") {
    return (
      !!roleInfo.isClerk ||
      !!roleInfo.isCategoryAdmin ||
      (roleInfo.ledDepartmentIds?.length ?? 0) > 0 ||
      !!roleInfo.writesReports
    );
  }

  // Recorder workspace: recorders only. A pure recorder gets nothing else
  // from this role — every other feature below requires a separate role.
  if (feature === "record") return !!roleInfo.isRecorder;

  // Messaging: staff + dept_admin + group_admin (canSendBulkMessage covers all)
  if (feature === "messaging") return roleInfo.canSendBulkMessage;

  // Content admins can access content + the leaders/about directory
  if (roleInfo.isContentAdmin) {
    return feature === "content" || feature === "leaders";
  }

  // Category (department) admins can access overview, contributions, scoped
  // reports, and expenses — they raise expense requests for their own funds
  // (approval is enforced server-side under the four-eyes rule).
  // They also run fundraising campaigns and pledges for their own
  // departments (decision 2; the backend scopes and re-checks).
  if (roleInfo.isCategoryAdmin) {
    return (
      feature === "overview" ||
      feature === "contributions" ||
      feature === "reports" ||
      feature === "expenses" ||
      feature === "campaigns" ||
      feature === "pledges"
    );
  }

  // Group admins can access overview, their scoped contributions, and scoped reports
  if (roleInfo.isGroupAdmin) {
    return feature === "overview" || feature === "contributions" || feature === "reports";
  }

  return false;
}

/** A recorder without staff rights: confined to the /record workspace. */
export function isPureRecorderFor(roleInfo: UserRoleInfo | undefined | null): boolean {
  return !!roleInfo?.isRecorder && !roleInfo?.isStaff;
}

/**
 * A clerk who is nothing else (R4): sees Department Reports only and lands
 * there after login. A clerk who also leads a department is not "pure".
 */
export function isPureClerkFor(roleInfo: UserRoleInfo | undefined | null): boolean {
  return (
    !!roleInfo?.isClerk &&
    !roleInfo?.isStaff &&
    !roleInfo?.isCategoryAdmin &&
    !(roleInfo?.ledDepartmentIds?.length ?? 0) &&
    !roleInfo?.writesReports
  );
}

/** May open the admin panel at all. */
export function canAccessAdminFor(roleInfo: UserRoleInfo | undefined | null): boolean {
  return !!(roleInfo?.isStaff || roleInfo?.isCategoryAdmin || roleInfo?.isGroupAdmin || roleInfo?.isContentAdmin);
}

/** May manage church content. */
export function canAccessContentFor(roleInfo: UserRoleInfo | undefined | null): boolean {
  return !!(roleInfo?.isStaff || roleInfo?.isContentAdmin);
}
