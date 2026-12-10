"use client";

/**
 * "for Tom, Amy · paid by Grace" on a payment whose lines a parent paid for
 * their children (ADR-0026), and the re-split target for such a payment.
 */

import type { ResplitTarget } from "@/components/family-giving/resplit-dialog";

export interface ChildLine {
  amount: string;
  status: string;
  contributionGroupId?: string | null;
  purposeId?: string | null;
  purposeName?: string | null;
  category?: { id: string; name: string } | null;
  paidBy?: { id: string; fullName: string } | null;
  member: { fullName: string };
}

/** First names of the children on the lines, A–Z (the list's line order is not the children's). */
export function childrenOf(lines: ChildLine[]): string[] {
  const names = new Set(lines.filter((l) => l.paidBy).map((l) => l.member.fullName.split(" ")[0]));
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}

export function ForChildrenChip({ lines }: { lines: ChildLine[] }) {
  const names = childrenOf(lines);
  const payer = lines.find((l) => l.paidBy)?.paidBy;
  if (!payer || names.length === 0) return null;
  return (
    <span
      className="mt-0.5 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary"
      data-testid="for-children-chip"
    >
      for {names.join(", ")} · paid by {payer.fullName}
    </span>
  );
}

/** The payment's lines paid for children (first such purpose, or the department as a whole: ADR-0027). */
export function resplitTargetOf(group: { contributions: ChildLine[] }): ResplitTarget | null {
  const first = group.contributions.find((l) => l.paidBy && l.contributionGroupId && l.status === "completed");
  if (!first?.paidBy || !first.contributionGroupId) return null;
  const purposeId = first.purposeId || null;
  const amount = group.contributions
    .filter((l) => (l.purposeId || null) === purposeId && (purposeId || l.category?.id === first.category?.id))
    .reduce((sum, l) => sum + Number.parseFloat(l.amount), 0);
  return {
    groupId: first.contributionGroupId,
    purposeId,
    categoryId: first.category?.id ?? null,
    purposeName: first.purposeName || first.category?.name || "this gift",
    payerId: first.paidBy.id,
    payerName: first.paidBy.fullName,
    amount: String(amount),
  };
}
