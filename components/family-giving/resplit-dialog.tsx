"use client";

/**
 * Re-split (ADR-0026, D-C7): a treasurer or admin changes how one payment's
 * lines on a children's purpose are shared between the payer's children, or
 * gives the money back to the payer. Same total, same receipt, no SMS; audited.
 */

import { useState } from "react";
import { useMutation } from "@apollo/client/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ChildSplitPanel } from "@/components/family-giving/child-split-panel";
import { RESPLIT_CONTRIBUTION } from "@/lib/graphql/child-giving";
import { childSplitProblem, customShares, type ChildSplit } from "@/lib/family-giving/split";
import { formatKes } from "@/lib/receipts/format";

export interface ResplitTarget {
  groupId: string;
  /** null: the lines given to the department as a whole (ADR-0027) */
  purposeId: string | null;
  categoryId?: string | null;
  purposeName: string;
  payerId: string;
  payerName: string;
  /** Total of the payment's lines on this purpose */
  amount: string;
}

export function ResplitDialog({
  target,
  onClose,
  onDone,
}: {
  target: ResplitTarget;
  onClose: () => void;
  onDone: () => void;
}) {
  const [split, setSplit] = useState<ChildSplit>({ mode: "equal", amounts: {} });
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resplit, { loading }] = useMutation(RESPLIT_CONTRIBUTION);
  const amount = String(Math.round(Number(target.amount)));

  const submit = async () => {
    const problem = childSplitProblem(split, amount) ?? (reason.trim() ? null : "Say why the split is being changed.");
    if (problem) {
      setError(problem);
      return;
    }
    try {
      const { data } = await resplit({
        variables: {
          groupId: target.groupId,
          purposeId: target.purposeId,
          allocations: split.mode === "custom" ? customShares(split) : null,
          forMyself: split.mode === "myself",
          reason: reason.trim(),
        },
      });
      const result = data?.resplitContribution;
      if (result?.success) {
        toast.success(result.message);
        onDone();
        onClose();
      } else {
        setError(result?.message ?? "Could not change the split.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not change the split.");
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change the split</DialogTitle>
          <DialogDescription>
            {formatKes(target.amount)} to {target.purposeName}, paid by {target.payerName}. The total and the receipt
            stay the same; no SMS is sent.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <ChildSplitPanel
            idPrefix="resplit"
            alwaysShow
            purposeId={target.purposeId}
            categoryId={target.categoryId}
            amount={amount}
            value={split}
            onChange={(v) => {
              setSplit(v);
              setError(null);
            }}
            parentId={target.payerId}
            whose="their"
          />
          <div className="space-y-1.5">
            <Label htmlFor="resplit-reason">Reason</Label>
            <Textarea
              id="resplit-reason"
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError(null);
              }}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? "Saving…" : "Save split"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
