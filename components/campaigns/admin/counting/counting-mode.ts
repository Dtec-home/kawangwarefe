/**
 * How a campaign counts money (ADR-0013, DEPARTMENT_CAMPAIGNS DC-4).
 *
 * TAGGED: only gifts given to the campaign (its code, a champion's code, or
 * picked at the desk). DEPARTMENT: every gift to its department, whichever
 * code or desk entry the giver used, including the department's past giving.
 * One wording for the form, the overview and the change dialogs.
 */

import type { CampaignCountFrom, CampaignCountingMode, CampaignStatus } from "@/lib/types/fundraising";

/** The scopes offered while CAMPAIGN_PURPOSE_SCOPE_ENABLED is off (ADR-0013). */
export const COUNTING_MODES = ["TAGGED", "DEPARTMENT"] as const satisfies readonly CampaignCountingMode[];
/** Every scope (ADR-0021): also one purpose of a department. */
export const ALL_COUNTING_MODES = ["TAGGED", "DEPARTMENT", "PURPOSE"] as const satisfies readonly CampaignCountingMode[];
export const COUNT_FROM_MODES = ["START", "DATE", "ALL"] as const satisfies readonly CampaignCountFrom[];

/** Department and purpose campaigns take gifts automatically, so they have a "count from". */
export function isAutoMode(mode: CampaignCountingMode): boolean {
  return mode === "DEPARTMENT" || mode === "PURPOSE";
}

export function countFromLabel(mode: CampaignCountFrom): string {
  if (mode === "ALL") return "All past giving";
  if (mode === "DATE") return "From a date I choose";
  return "From the campaign start";
}

/** Statuses in which the counting mode is set on the form; afterwards it takes a second approver. */
const FORM_STATUSES: readonly CampaignStatus[] = ["DRAFT", "PENDING_APPROVAL"];

export function countingIsOnForm(status: CampaignStatus | null): boolean {
  return status === null || FORM_STATUSES.includes(status);
}

function department(name: string | null | undefined): string {
  return name?.trim() || "the department";
}

function purpose(name: string | null | undefined): string {
  return name?.trim() || "one purpose";
}

export function countingModeLabel(
  mode: CampaignCountingMode,
  departmentName?: string | null,
  purposeName?: string | null,
): string {
  if (mode === "DEPARTMENT") return `All ${department(departmentName)} giving`;
  if (mode === "PURPOSE") return purposeName?.trim() ? `All ${purposeName.trim()} giving` : "All giving to one purpose";
  return "Gifts to this campaign only";
}

export function countingModeHint(
  mode: CampaignCountingMode,
  departmentName?: string | null,
  purposeName?: string | null,
): string {
  const name = department(departmentName);
  if (mode === "DEPARTMENT") {
    return `Every gift to ${name} counts, whichever account code or desk entry the giver used. Gifts to a purpose that has its own campaign go to that campaign. Only one campaign per department can do this at a time.`;
  }
  if (mode === "PURPOSE") {
    return `Every gift to ${purpose(purposeName)} in ${name} counts, whichever code or desk entry the giver used. Only one campaign per purpose can do this at a time.`;
  }
  return `Only gifts made with this campaign's code, a champion's code, or picked for it at the desk count. Other ${name} giving stays with the department.`;
}

/** For mid-sentence use: "Counts all Land Purchase giving" keeps the department's name. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** What approving a change will do, for the request and approval dialogs. */
export function countingChangeEffect(mode: CampaignCountingMode, departmentName?: string | null): string {
  const name = department(departmentName);
  if (mode === "DEPARTMENT") {
    return `Once approved, every past and future ${name} gift is counted by this campaign, and those gifts clear the givers' open pledges. Nothing is posted to WhatsApp.`;
  }
  if (mode === "PURPOSE") {
    return `Once approved, gifts to the purpose from the chosen "count from" date are counted by this campaign, and those gifts clear the givers' open pledges. Nothing is posted to WhatsApp.`;
  }
  return `Once approved, new ${name} gifts stay with the department unless given to this campaign. Gifts already counted stay counted.`;
}
