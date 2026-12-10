"use client";

/**
 * "For my children" (ADR-0026 D-C5, ADR-0027 K4): shown under a give / desk /
 * C2B line whose campaign, department or purpose has the children's code on,
 * when the giver has children. "For myself" is the default; the giver may
 * share the gift equally between their children or type their own amounts.
 * The panel also shows the Pay Bill code that does the same ("SHAMBA-KIDS").
 */

import { useQuery } from "@apollo/client/react";
import { Baby } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CHILD_SPLIT_PREVIEW } from "@/lib/graphql/child-giving";
import {
  MYSELF_SPLIT,
  childSplitProblem,
  equalShares,
  type ChildSplit,
  type ChildSplitMode,
} from "@/lib/family-giving/split";
import { formatKes } from "@/lib/receipts/format";

export interface ChildSplitPanelProps {
  /** The purpose, else the department as a whole; a campaign when one is named. */
  purposeId?: string | null;
  categoryId?: string | null;
  campaignId?: string | null;
  amount: string;
  value: ChildSplit | undefined;
  onChange: (value: ChildSplit) => void;
  /** Staff entering someone else's gift; omit for the signed-in giver */
  parentId?: string | null;
  /** "my" for the giver, "their" for staff */
  whose?: "my" | "their";
  idPrefix?: string;
  /** Show even where the children's code is off (re-splitting a recorded gift) */
  alwaysShow?: boolean;
}

export function ChildSplitPanel({
  purposeId,
  categoryId,
  campaignId,
  amount,
  value,
  onChange,
  parentId,
  whose = "my",
  idPrefix = "split",
  alwaysShow = false,
}: ChildSplitPanelProps) {
  const numeric = Number((amount || "").replace(/,/g, ""));
  const { data } = useQuery(CHILD_SPLIT_PREVIEW, {
    variables: {
      purposeId: purposeId || null,
      categoryId: categoryId || null,
      campaignId: campaignId || null,
      amount: numeric >= 1 ? String(Math.floor(numeric)) : "0",
      parentId: parentId ?? null,
    },
    skip: !purposeId && !categoryId && !campaignId,
    errorPolicy: "ignore",
    fetchPolicy: "cache-and-network",
  });
  const preview = data?.childSplitPreview;
  if (!preview || (!preview.kidsCodeOn && !alwaysShow) || preview.children.length === 0) return null;

  const split = value ?? MYSELF_SPLIT;
  const problem = childSplitProblem(split, amount);
  const setMode = (mode: ChildSplitMode) => {
    if (mode === "custom" && Object.keys(split.amounts).length === 0) {
      const ids = preview.shares.length ? preview.shares.map((s) => s.childId) : preview.children.map((c) => c.childId);
      onChange({ mode, amounts: equalShares(numeric, ids) });
    } else {
      onChange({ ...split, mode });
    }
  };
  const setAmount = (childId: string, text: string) =>
    onChange({ ...split, amounts: { ...split.amounts, [childId]: text.replace(/[^\d]/g, "") } });

  const options: { mode: ChildSplitMode; label: string }[] = [
    { mode: "myself", label: whose === "my" ? "For myself" : "For the giver" },
    { mode: "equal", label: whose === "my" ? "For my children, equally" : "For their children, equally" },
    { mode: "custom", label: "Choose amounts" },
  ];

  return (
    <fieldset className="space-y-3 rounded-md border bg-muted/30 p-3" data-testid="child-split-panel">
      <legend className="flex items-center gap-1.5 px-1 text-sm font-medium">
        <Baby className="h-4 w-4" aria-hidden />
        {whose === "my" ? "For my children" : "For their children"}
      </legend>
      <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="How to share this gift">
        {options.map((o) => (
          <label key={o.mode} className="flex items-center gap-1.5 text-sm">
            <input
              type="radio"
              name={`${idPrefix}-mode`}
              checked={split.mode === o.mode}
              onChange={() => setMode(o.mode)}
            />
            {o.label}
          </label>
        ))}
      </div>

      {split.mode === "equal" && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {preview.shares.length > 0
            ? preview.shares.map((s) => `${s.firstName} ${formatKes(s.amount)}`).join(" · ")
            : "Enter an amount to see each child's share."}
        </p>
      )}

      {split.mode === "custom" && (
        <div className="space-y-2">
          {preview.children.map((child) => {
            const id = `${idPrefix}-${child.childId}`;
            return (
              <div key={child.childId} className="flex items-center gap-2">
                <Label htmlFor={id} className="w-40 truncate text-sm font-normal">
                  {child.fullName}
                </Label>
                <Input
                  id={id}
                  inputMode="numeric"
                  className="h-8 w-28"
                  placeholder="0"
                  value={split.amounts[child.childId] ?? ""}
                  onChange={(e) => setAmount(child.childId, e.target.value)}
                />
              </div>
            );
          })}
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
        </div>
      )}

      {split.mode === "myself" && (
        <p className="text-sm text-muted-foreground">
          {whose === "my" ? "This gift is recorded as your own." : "This gift is recorded as the giver's own."}
        </p>
      )}

      {preview.kidsCode && (
        <p className="text-xs text-muted-foreground" data-testid="kids-code-hint">
          On M-Pesa Pay Bill, account number <span className="font-mono font-medium">{preview.kidsCode}</span> gives
          for {whose === "my" ? "your" : "their"} children.
        </p>
      )}
    </fieldset>
  );
}
