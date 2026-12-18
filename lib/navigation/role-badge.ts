/** The role shown under "Church Admin" in the sidebar, in either look (F2.4 tones). */

import type { RoleTone } from "@/components/ui/status-badge";

export interface RoleBadgeFlags {
  isStaff?: boolean;
  isContentAdmin?: boolean;
  isCategoryAdmin?: boolean;
  isGroupAdmin?: boolean;
  canSendBulkMessage?: boolean;
  isPureRecorder?: boolean;
  isClerk?: boolean;
}

export function roleBadgeFor(flags: RoleBadgeFlags): { text: string; tone: RoleTone } | null {
  if (flags.isStaff) return { text: "Staff Admin", tone: "primary" };
  if (flags.isContentAdmin) return { text: "Content Admin", tone: "info" };
  if (flags.isCategoryAdmin) return { text: "Dept Admin", tone: "warning" };
  if (flags.isGroupAdmin) return { text: "Group Admin", tone: "success" };
  if (flags.canSendBulkMessage) return { text: "Messaging", tone: "neutral" };
  if (flags.isPureRecorder) return { text: "Recorder", tone: "info" };
  if (flags.isClerk) return { text: "Clerk", tone: "info" };
  return null;
}
