/**
 * The "For my children" choice on a give / desk / C2B line (ADR-0026 D-C5, ADR-0027 K4).
 *
 * - "myself" (default): the gift is the giver's own.
 * - "equal": the server splits equally between the giver's children.
 * - "custom": the amounts typed per child; they must add up to the line amount.
 *
 * Offered only where the children's code is on (campaign, department or purpose).
 */

import type { ChildShareInput } from "@/lib/graphql/child-giving";

export type ChildSplitMode = "equal" | "custom" | "myself";

export interface ChildSplit {
  mode: ChildSplitMode;
  /** childId -> amount typed (custom mode); blank or missing = not given for */
  amounts: Record<string, string>;
}

export const MYSELF_SPLIT: ChildSplit = { mode: "myself", amounts: {} };
export const EQUAL_SPLIT: ChildSplit = { mode: "equal", amounts: {} };

/** The mutation fields for a line: nothing for the giver's own gift (the default). */
export function childSplitInput(split: ChildSplit | undefined): {
  childAllocations?: ChildShareInput[];
  forChildren?: boolean;
} {
  if (!split || split.mode === "myself") return {};
  if (split.mode === "equal") return { forChildren: true };
  return { childAllocations: customShares(split) };
}

export function customShares(split: ChildSplit): ChildShareInput[] {
  return Object.entries(split.amounts)
    .map(([childId, amount]) => ({ childId, amount: amount.replace(/,/g, "").trim() }))
    .filter((share) => share.amount !== "" && Number(share.amount) > 0);
}

/** What is wrong with a custom split for ``amount``, or null. */
export function childSplitProblem(split: ChildSplit | undefined, amount: string): string | null {
  if (!split || split.mode !== "custom") return null;
  const shares = customShares(split);
  if (shares.length === 0) return "Give an amount for at least one child.";
  if (shares.some((s) => !/^\d+$/.test(s.amount))) return "Children's amounts must be whole shillings.";
  const total = shares.reduce((sum, s) => sum + Number(s.amount), 0);
  const wanted = Number((amount || "").replace(/,/g, ""));
  if (total !== wanted) {
    return `The children's amounts add up to KES ${total.toLocaleString("en-KE")}, not KES ${wanted.toLocaleString("en-KE")}.`;
  }
  return null;
}

/** Equal shares in whole shillings, the leftover one each to the first (eldest) children. */
export function equalShares(amount: number, childIds: string[]): Record<string, string> {
  if (childIds.length === 0 || !Number.isFinite(amount) || amount <= 0) return {};
  const whole = Math.floor(amount);
  const base = Math.floor(whole / childIds.length);
  const leftover = whole - base * childIds.length;
  return Object.fromEntries(childIds.map((id, i) => [id, String(base + (i < leftover ? 1 : 0))]));
}
