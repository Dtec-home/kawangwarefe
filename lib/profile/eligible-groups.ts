/**
 * The group pool a member may pick from for a department: its allowed groups
 * when set, otherwise every group. Pure. Lives outside the profile page file:
 * a Next.js page may only export page fields (MP-11 F.18).
 */

export interface GroupItem {
  id: string;
  name: string;
}

export function eligibleGroupsFor(
  department: { allowedGroups?: GroupItem[] } | null,
  allGroups: GroupItem[]
): GroupItem[] {
  if (department?.allowedGroups && department.allowedGroups.length > 0) {
    return department.allowedGroups;
  }
  return allGroups;
}
