/** The two questions asked before an expense is voided, or sent through KCB. */

"use client";

import { useState } from "react";
import { useMutation } from "@apollo/client/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { INITIATE_KCB_DISBURSEMENT, VOID_EXPENSE } from "@/lib/graphql/expenses";
import { formatKes, type Expense, type ExpenseMutationResult } from "./expense";
import { DetailRows } from "./detail-rows";

interface Props {
  expense: Expense;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function VoidExpenseDialog({ expense, isOwnRequest, open, onOpenChange, onSaved }: Props & { isOwnRequest: boolean }) {
  const [reason, setReason] = useState("");
  const [voidExpense, { loading }] = useMutation<{ voidExpense: ExpenseMutationResult }>(VOID_EXPENSE);
  const verb = isOwnRequest ? "cancel" : "void";

  const handleVoid = async () => {
    if (!reason.trim()) {
      toast.error("A reason is required");
      return;
    }
    try {
      const { data } = await voidExpense({ variables: { id: expense.id, reason: reason.trim() } });
      if (data?.voidExpense.success) {
        toast.success(data.voidExpense.message || `Request ${isOwnRequest ? "cancelled" : "voided"}`);
        setReason("");
        onSaved();
        onOpenChange(false);
      } else {
        toast.error(data?.voidExpense.message || `Failed to ${verb}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to ${verb}`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) setReason(""); onOpenChange(v); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isOwnRequest ? "Cancel Request" : "Void Expense"}</DialogTitle>
          <DialogDescription>
            {isOwnRequest
              ? "Cancelling withdraws this request. Give a reason for the record."
              : "Voiding leaves this expense out of the fund's balance. Give a reason for the record."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="void-reason">Reason *</Label>
          <Textarea id="void-reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Close</Button>
          <Button variant="destructive" onClick={handleVoid} disabled={loading}>
            {isOwnRequest ? "Cancel Request" : "Void Expense"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Real money leaves the church's account, so the details are shown again first. */
export function DisburseExpenseDialog({ expense, open, onOpenChange, onSaved }: Props) {
  const [initiateDisbursement, { loading }] = useMutation<{ initiateKcbDisbursement: ExpenseMutationResult }>(INITIATE_KCB_DISBURSEMENT);
  const toBank = expense.payoutChannel === "bank";

  const handleConfirm = async () => {
    try {
      const { data } = await initiateDisbursement({ variables: { id: expense.id } });
      if (data?.initiateKcbDisbursement.success) {
        toast.success(data.initiateKcbDisbursement.message || "Disbursement initiated");
        onOpenChange(false);
      } else {
        toast.error(data?.initiateKcbDisbursement.message || "Failed to initiate disbursement");
      }
    } catch {
      toast.error("We lost the connection, so the payment may have been sent. Check with KCB before trying again.");
    }
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Disburse via KCB</DialogTitle>
          <DialogDescription>
            This sends real money and cannot be undone once KCB accepts it. Check the details first.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-md border border-border bg-muted/40 px-3">
          <DetailRows
            rows={[
              ["Amount", formatKes(expense.amount)],
              ["Payee", expense.payee],
              ["Fund", expense.category?.name],
              ["Send to", toBank ? "Bank account" : "Mobile number"],
              [toBank ? "Account number" : "Phone number", (toBank ? expense.beneficiaryAccountNumber : expense.beneficiaryPhoneNumber) || "—"],
              ["Bank code", toBank ? expense.beneficiaryBankCode : null],
            ]}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>Cancel</Button>
          <Button onClick={handleConfirm} disabled={loading}>{loading ? "Sending..." : "Confirm & Disburse"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
