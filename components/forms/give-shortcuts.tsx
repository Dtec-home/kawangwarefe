"use client";

/**
 * Giving shortcuts (UI revamp S7, US-E9): "Give again" fills the form with
 * the member's last payment (the same departments, purposes and amounts),
 * and quick amounts fill a single gift with one tap. Nothing is sent: the
 * member still reviews and confirms as before.
 */

import { gql } from "@apollo/client";
import { useQuery } from "@apollo/client/react";
import { RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";

export const LAST_GIFT = gql`
  query LastGift($phoneNumber: String!) {
    myContributions(phoneNumber: $phoneNumber, limit: 20) {
      id
      amount
      status
      isCompleted
      contributionGroupId
      purposeId
      purposeName
      forChild
      category {
        id
        name
      }
    }
  }
`;

interface LastGiftRow {
  id: string;
  amount: string;
  status: string;
  isCompleted: boolean;
  contributionGroupId: string | null;
  purposeId: string | null;
  purposeName: string | null;
  forChild: boolean | null;
  category: { id: string; name: string } | null;
}

export interface GiftLine {
  categoryId: string;
  amount: string;
  purposeId?: string;
  memberIdentifier?: string;
}

/** The lines of the member's most recent completed payment, newest first (one payment may hold several). */
export function lastPaymentLines(rows: readonly LastGiftRow[]): (GiftLine & { label: string })[] {
  const done = rows.filter((r) => r.isCompleted && r.category);
  if (done.length === 0) return [];
  const first = done[0];
  const same = first.contributionGroupId
    ? done.filter((r) => r.contributionGroupId === first.contributionGroupId)
    : [first];
  return same.map((r) => ({
    categoryId: r.category!.id,
    purposeId: r.purposeId ?? "",
    amount: String(Math.round(Number.parseFloat(r.amount))),
    memberIdentifier: "",
    label: r.purposeName ? `${r.category!.name} – ${r.purposeName}` : r.category!.name,
  }));
}

const kes = (amount: string) => `KES ${Number.parseFloat(amount).toLocaleString("en-KE")}`;

export function GiveAgain({ phoneNumber, onUse }: { phoneNumber: string; onUse: (lines: GiftLine[]) => void }) {
  const { data } = useQuery<{ myContributions: LastGiftRow[] }>(LAST_GIFT, {
    variables: { phoneNumber },
    skip: !phoneNumber,
    fetchPolicy: "cache-and-network",
  });
  const lines = lastPaymentLines(data?.myContributions ?? []);
  if (lines.length === 0) return null;
  const summary = lines.map((l) => `${l.label} ${kes(l.amount)}`).join(" + ");
  return (
    <div className="flex flex-col gap-2 rounded-md border bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 text-sm">
        <p className="font-medium">Your last gift</p>
        <p className="truncate text-muted-foreground" title={summary}>
          {summary}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-11 shrink-0 sm:h-9"
        onClick={() => onUse(lines.map(({ label: _label, ...line }) => line))}
      >
        <RotateCcw aria-hidden className="mr-2 h-4 w-4" />
        Give again
      </Button>
    </div>
  );
}

export const QUICK_AMOUNTS = ["100", "200", "500", "1000", "2000", "5000"] as const;

export function QuickAmounts({ value, onPick }: { value: string; onPick: (amount: string) => void }) {
  return (
    <div role="group" aria-label="Quick amounts" className="flex flex-wrap gap-2">
      {QUICK_AMOUNTS.map((amount) => (
        <Button
          key={amount}
          type="button"
          size="sm"
          variant={value === amount ? "default" : "outline"}
          aria-pressed={value === amount}
          className="h-10 min-w-16 sm:h-8"
          onClick={() => onPick(amount)}
        >
          {Number(amount).toLocaleString("en-KE")}
        </Button>
      ))}
    </div>
  );
}
