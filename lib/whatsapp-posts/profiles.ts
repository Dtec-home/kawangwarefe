/**
 * Between post profiles (S6) and the editor's `PostSettings`. Pure.
 */

import type { PostProfile, PostProfileInput, PostProfileKind, ListSort } from "@/lib/graphql/post-profiles";

import { completeLayout, layoutInput } from "./layout";
import { SCHEDULE_KINDS, type PostBlock, type PostSettings, type ScheduleKind } from "./types";

export interface ProfileDraft {
  name: string;
  kind: PostProfileKind;
  departmentId: string | null;
  groupId: string;
  isChurchDefault: boolean;
  listSort: ListSort;
  listShowAmounts: boolean;
  listIncludeGuests: boolean;
  settings: PostSettings;
}

export const KIND_LABELS: Record<PostProfileKind, string> = { totals: "Daily totals", list: "Long list" };

function scheduleKind(value: string): ScheduleKind {
  return (SCHEDULE_KINDS as readonly string[]).includes(value) ? (value as ScheduleKind) : "daily";
}

/** A fresh profile: once a day (totals at 20:00, the list at 21:00), only when something changed. */
export function newDraft(kind: PostProfileKind, blocks: PostBlock[], departmentId: string | null = null): ProfileDraft {
  return {
    name: "",
    kind,
    departmentId,
    groupId: "",
    isChurchDefault: false,
    listSort: "amount_desc",
    listShowAmounts: true,
    listIncludeGuests: true,
    settings: {
      scheduleKind: "daily",
      intervalMinutes: 60,
      windowStart: "08:00",
      windowEnd: "20:00",
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      fixedTimes: [],
      finalPostTime: kind === "list" ? "21:00" : "20:00",
      onlyWhenChanged: true,
      postWhenZero: false,
      layout: completeLayout(blocks.map((b) => ({ ...b, enabled: true })), blocks),
      introText: "",
      closingText: "",
    },
  };
}

export function toDraft(profile: PostProfile, blocks: PostBlock[]): ProfileDraft {
  return {
    name: profile.name,
    kind: profile.kind,
    departmentId: profile.departmentId,
    groupId: profile.groupId,
    isChurchDefault: profile.isChurchDefault,
    listSort: profile.listSort,
    listShowAmounts: profile.listShowAmounts,
    listIncludeGuests: profile.listIncludeGuests,
    settings: {
      scheduleKind: scheduleKind(profile.scheduleKind),
      intervalMinutes: profile.intervalMinutes,
      windowStart: profile.windowStart,
      windowEnd: profile.windowEnd,
      daysOfWeek: [...profile.daysOfWeek],
      fixedTimes: [...profile.fixedTimes],
      finalPostTime: profile.finalPostTime,
      onlyWhenChanged: profile.onlyWhenChanged,
      postWhenZero: profile.postWhenZero,
      layout: completeLayout(profile.layout, blocks.length ? blocks : profile.layout),
      introText: profile.introText,
      closingText: profile.closingText,
    },
  };
}

/** The mutation input; `create` adds the kind and owner, which cannot change later. */
export function toProfileInput(draft: ProfileDraft, { create }: { create: boolean }): PostProfileInput {
  const s = draft.settings;
  const input: PostProfileInput = {
    name: draft.name.trim(),
    scheduleKind: s.scheduleKind,
    intervalMinutes: s.intervalMinutes,
    windowStart: s.windowStart,
    windowEnd: s.windowEnd,
    daysOfWeek: [...new Set(s.daysOfWeek)].sort((a, b) => a - b),
    fixedTimes: [...new Set(s.fixedTimes.map((t) => t.trim()).filter(Boolean))].sort(),
    finalPostTime: s.finalPostTime,
    onlyWhenChanged: s.onlyWhenChanged,
    postWhenZero: s.postWhenZero,
    introText: s.introText,
    closingText: s.closingText,
    groupId: draft.groupId.trim(),
  };
  if (draft.kind === "totals") input.layout = layoutInput(s.layout);
  else Object.assign(input, {
    listSort: draft.listSort, listShowAmounts: draft.listShowAmounts, listIncludeGuests: draft.listIncludeGuests,
  });
  if (draft.isChurchDefault) input.isChurchDefault = true;
  if (create) Object.assign(input, { kind: draft.kind, departmentId: draft.departmentId });
  return input;
}

/** "Church", "Youth department" — who a profile belongs to. */
export function ownerLabel(profile: Pick<PostProfile, "departmentName">): string {
  return profile.departmentName ? `${profile.departmentName} department` : "Church";
}
