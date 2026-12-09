"use client";

/**
 * One "For my children" panel per give/desk line (ADR-0026, ADR-0027). The
 * panel hides itself unless the line's campaign, department or purpose has the
 * children's code on and the giver has children.
 */

import type { CategoryAmount } from "@/components/forms/multi-category-selector";
import { ChildSplitPanel } from "@/components/family-giving/child-split-panel";
import type { ChildSplit } from "@/lib/family-giving/split";

export interface LineChildSplitsProps {
  lines: CategoryAmount[];
  onChange: (lines: CategoryAmount[]) => void;
  parentId?: string | null;
  whose?: "my" | "their";
}

export function LineChildSplits({ lines, onChange, parentId, whose = "my" }: LineChildSplitsProps) {
  const set = (index: number, childSplit: ChildSplit) =>
    onChange(lines.map((line, i) => (i === index ? { ...line, childSplit } : line)));
  return (
    <>
      {lines.map((line, index) =>
        line.purposeId || line.categoryId ? (
          <ChildSplitPanel
            key={`${index}-${line.categoryId}-${line.purposeId ?? ""}-${line.campaignId ?? ""}`}
            idPrefix={`line-${index}-split`}
            purposeId={line.purposeId}
            categoryId={line.categoryId}
            campaignId={line.campaignId}
            amount={line.amount}
            value={line.childSplit}
            onChange={(value) => set(index, value)}
            parentId={parentId}
            whose={whose}
          />
        ) : null
      )}
    </>
  );
}
