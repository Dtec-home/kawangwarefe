/** One expense: what it is, where it has got to, and what the viewer may do with it. */

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client/react";
import { Banknote, CheckCircle, ExternalLink, Pencil, Receipt, Send, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { APPROVE_EXPENSE, GET_EXPENSE, MARK_EXPENSE_PAID } from "@/lib/graphql/expenses";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { DetailRows } from "./detail-rows";
import { describeExpense, formatExpenseDate, formatKes, paymentMethodLabel, type Expense, type ExpenseMutationResult } from "./expense";
import { DisburseExpenseDialog, VoidExpenseDialog } from "./expense-dialogs";
import { ExpenseStatusBadge } from "./expense-status-badge";

export function ExpenseDetail({ id }: { id: string }) {
  const { data, loading, error, refetch, startPolling, stopPolling } = useQuery<{ expense: Expense | null }>(GET_EXPENSE, {
    variables: { id },
    fetchPolicy: "cache-and-network",
  });
  const expense = data?.expense;
  const sending = expense?.status === "disbursing";

  // A KCB payout finishes on its own: keep looking until it does.
  useEffect(() => {
    if (sending) startPolling(4000);
    else stopPolling();
    return () => stopPolling();
  }, [sending, startPolling, stopPolling]);

  if (!expense && loading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (!expense && error) return <ErrorState title="We couldn't load this expense" onRetry={() => refetch()} />;
  if (!expense) {
    return <Empty icon={Receipt} title="Expense not found" description="It may belong to a fund you don't look after." />;
  }
  return <ExpenseCard expense={expense} onChanged={() => void refetch()} />;
}

function ExpenseCard({ expense: e, onChanged }: { expense: Expense; onChanged: () => void }) {
  const { isStaff } = useUserRole();
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const [dialog, setDialog] = useState<"void" | "disburse" | null>(null);
  const [approveExpense, { loading: approving }] = useMutation<{ approveExpense: ExpenseMutationResult }>(APPROVE_EXPENSE);
  const [markExpensePaid, { loading: marking }] = useMutation<{ markExpensePaid: ExpenseMutationResult }>(MARK_EXPENSE_PAID);
  const busy = approving || marking;

  const report = (result: ExpenseMutationResult | undefined, failed: string) => {
    if (result?.success) {
      toast.success(result.message);
      onChanged();
    } else {
      toast.error(result?.message || failed);
    }
  };

  const handleApprove = async () => {
    const ok = await confirm({
      title: "Approve this expense?",
      description: `${describeExpense(e)}. Once approved it can be paid out.`,
      confirmText: "Approve",
    });
    if (!ok) return;
    try {
      report((await approveExpense({ variables: { id: e.id } })).data?.approveExpense, "Failed to approve");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve");
    }
  };

  const handleMarkPaid = async () => {
    const ok = await confirm({
      title: "Mark this expense as paid?",
      description: `${describeExpense(e)}. Only do this after the money has actually been paid. It will count as money out of the fund.`,
      confirmText: "Mark paid",
    });
    if (!ok) return;
    try {
      report((await markExpensePaid({ variables: { id: e.id } })).data?.markExpensePaid, "Failed to mark paid");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to mark paid");
    }
  };

  const canEdit = e.status === "pending" && (isStaff || e.requestedByMe);
  const canVoid = isStaff ? e.status === "pending" || e.status === "approved" : e.status === "pending" && e.requestedByMe;
  const hasActions = e.canApprove || e.canMarkPaid || e.canDisburse || canEdit || canVoid;
  const action = { size: "mobile" as const, className: "w-full sm:w-auto" };
  const attachment = e.attachmentUrl && /^https?:\/\//i.test(e.attachmentUrl) ? e.attachmentUrl : null;

  return (
    <div className="space-y-4">
      <ConfirmDialog />
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 space-y-0">
          <div className="min-w-0 space-y-1">
            <CardTitle className="text-2xl">{formatKes(e.amount)}</CardTitle>
            <p className="font-medium [overflow-wrap:anywhere]">{e.payee}</p>
          </div>
          <ExpenseStatusBadge status={e.status} />
        </CardHeader>
        <CardContent className="space-y-4">
          {hasActions && (
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap" data-testid="expense-actions">
              {e.canApprove && (
                <Button {...action} onClick={handleApprove} disabled={busy}><CheckCircle aria-hidden="true" />Approve</Button>
              )}
              {e.canDisburse && (
                <Button {...action} onClick={() => setDialog("disburse")} disabled={busy}><Send aria-hidden="true" />Disburse via KCB</Button>
              )}
              {e.canMarkPaid && (
                <Button {...action} variant={e.canDisburse ? "outline" : "default"} onClick={handleMarkPaid} disabled={busy}>
                  <Banknote aria-hidden="true" />Mark Paid
                </Button>
              )}
              {canEdit && (
                <Button {...action} variant="outline" asChild>
                  <Link href={`/admin/expenses/${e.id}/edit`}><Pencil aria-hidden="true" />Edit</Link>
                </Button>
              )}
              {canVoid && (
                <Button {...action} variant="destructive" onClick={() => setDialog("void")} disabled={busy}>
                  <XCircle aria-hidden="true" />{isStaff ? "Void" : "Cancel request"}
                </Button>
              )}
            </div>
          )}
          <DetailRows
            rows={[
              ["Fund", e.category?.name],
              ["Purpose", e.purpose?.name],
              ["Campaign", e.campaignTitle],
              ["Date", formatExpenseDate(e.expenseDate)],
              ["Description", e.description],
              ["Payment method", paymentMethodLabel(e.paymentMethod)],
              ["Reference", e.referenceNumber],
              ["Receipt", attachment && (
                <a href={attachment} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-info hover:underline">
                  Open <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                </a>
              )],
            ]}
          />
        </CardContent>
      </Card>

      {(e.payoutChannel === "bank" || e.payoutChannel === "mobile_money") && (
        <Card>
          <CardHeader><CardTitle className="text-base">Payout through KCB</CardTitle></CardHeader>
          <CardContent>
            <DetailRows
              rows={
                [
                  ["Send to", e.payoutChannel === "bank" ? "Bank account" : "Mobile number"],
                  ["Account number", e.payoutChannel === "bank" ? e.beneficiaryAccountNumber : null],
                  ["Bank code", e.payoutChannel === "bank" ? e.beneficiaryBankCode : null],
                  ["Phone number", e.payoutChannel === "mobile_money" ? e.beneficiaryPhoneNumber : null],
                  ["Last attempt", e.kcbDisbursement && <span className="capitalize">{e.kcbDisbursement.status}</span>],
                  ["KCB reference", e.kcbDisbursement?.kcbTransactionId],
                  ["KCB said", e.kcbDisbursement?.resultDesc],
                ]
              }
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="text-base">Who did what</CardTitle></CardHeader>
        <CardContent>
          <DetailRows
            rows={[
              ["Requested by", e.recordedBy],
              ["Approved by", e.approvedBy],
              ["Paid by", e.paidBy],
              ["Voided because", e.voidReason],
            ]}
          />
        </CardContent>
      </Card>

      <VoidExpenseDialog
        expense={e}
        isOwnRequest={!isStaff}
        open={dialog === "void"}
        onOpenChange={(open) => setDialog(open ? "void" : null)}
        onSaved={onChanged}
      />
      <DisburseExpenseDialog
        expense={e}
        open={dialog === "disburse"}
        onOpenChange={(open) => setDialog(open ? "disburse" : null)}
        onSaved={onChanged}
      />
    </div>
  );
}
