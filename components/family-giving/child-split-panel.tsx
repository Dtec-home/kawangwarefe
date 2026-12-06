"use client";

/**
 * "For my children" (ADR-0026, D-C5): shown under a give / desk / C2B line whose
 * purpose is for children when the giver has children. The equal split is the
 * default and is shown as it will be recorded; the giver may type their own
 * amounts or keep the gift as their own.
 */

import { useQuery } from "@apollo/client/react";
import { Baby } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CHILD_SPLIT_PREVIEW } from "@/lib/graphql/child-giving";
import {
  EQUAL_SPLIT,
  childSplitProblem,
  equalShares,
  type ChildSplit,
  type ChildSplitMode,
} from "@/lib/family-giving/split";
import { formatKes } from "@/lib/receipts/format";

export interface ChildSplitPanelProps {
  purposeId: string;
  amount: string;
  value: ChildSplit | undefined;
  onChange: (value: ChildSplit) => void;
  /** Staff entering someone else's gift; omit for the signed-in giver */
  parentId?: string | null;
  /** "my" for the giver, "their" for staff */
  whose?: "my" | "their";
  idPrefix?: string;
}

export function ChildSplitPanel({
  purposeId,
  amount,
  value,
  onChange,
  parentId,
  whose = "my",
  idPrefix = "split",
}: ChildSplitPanelProps) {
  const numeric = Number((amount || "").replace(/,/g, ""));
  const { data } = useQuery(CHILD_SPLIT_PREVIEW, {
    variables: { purposeId, amount: numeric >= 1 ? String(Math.floor(numeric)) : "0", parentId: parentId ?? null },
    skip: !purposeId,
    errorPolicy: "ignore",
    fetchPolicy: "cache-and-network",
  });
  const preview = data?.childSplitPreview;
  if (!preview || !preview.givesForChildren || preview.children.length === 0) return null;

  const split = value ?? EQUAL_SPLIT;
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
    { mode: "equal", label: "Share equally" },
    { mode: "custom", label: "Choose amounts" },
    { mode: "myself", label: whose === "my" ? "For myself" : "For the giver" },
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
    </fieldset>
  );
}
