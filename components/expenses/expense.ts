/** Shapes and wording shared by the expense screens (list, request, detail, edit). */

import { statusToVariant, type StatusVariant } from "@/components/ui/status-badge";

export interface KcbDisbursement {
  id: string;
  status: string;
  kcbTransactionId: string | null;
  resultDesc: string | null;
  amount: string;
  createdAt: string | null;
  completedAt: string | null;
}

export interface Expense {
  id: string;
  amount: string;
  expenseDate: string | null;
  payee: string;
  description: string | null;
  paymentMethod: string | null;
  referenceNumber: string | null;
  status: string;
  category: { id: string; name: string } | null;
  purpose: { id: string; name: string } | null;
  recordedBy: string | null;
  approvedBy: string | null;
  paidBy: string | null;
  voidReason: string;
  requestedByMe: boolean;
  canApprove: boolean;
  canMarkPaid: boolean;
  canDisburse: boolean;
  attachmentUrl: string | null;
  createdAt: string | null;
  payoutChannel: string | null;
  beneficiaryAccountNumber: string | null;
  beneficiaryPhoneNumber: string | null;
  beneficiaryBankCode: string | null;
  campaignId?: string | null;
  campaignTitle?: string | null;
  kcbDisbursement: KcbDisbursement | null;
}

export interface ExpenseMutationResult {
  success: boolean;
  message: string;
  expense?: { id: string } | null;
}

/** The methods the server accepts (Expense.PAYMENT_METHOD_CHOICES). */
export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "mpesa", label: "M-Pesa" },
  { value: "bank", label: "Bank transfer" },
  { value: "cheque", label: "Cheque" },
];

export const EXPENSE_STATUSES = [
  { value: "pending", label: "Requested" },
  { value: "approved", label: "Approved" },
  { value: "disbursing", label: "Disbursing" },
  { value: "paid", label: "Paid" },
  { value: "rejected", label: "Voided" },
];

/** Statuses that reduce a fund's balance (Expense.COUNTED_STATUSES on the server). */
const COUNTED_STATUSES = new Set(["approved", "disbursing", "paid"]);

export function statusLabel(status: string): string {
  if (status === "voided") return "Voided";
  return EXPENSE_STATUSES.find((s) => s.value === status)?.label ?? status;
}

export function statusVariant(status: string): StatusVariant {
  if (status === "voided") return "destructive";
  if (status === "disbursing") return "info";
  return statusToVariant(status);
}

export function paymentMethodLabel(method: string | null): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method ?? "";
}

export function formatKes(amount: string | number): string {
  return `KES ${Number(amount || 0).toLocaleString()}`;
}

export function formatExpenseDate(date: string | null): string {
  if (!date) return "—";
  return new Date(date).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** "KES 12,500 to Roof contractor from Building Fund", for confirmations. */
export function describeExpense(e: Expense): string {
  return `${formatKes(e.amount)} to ${e.payee}${e.category ? ` from ${e.category.name}` : ""}`;
}

/** Money already taken out of the funds by these expenses. */
export function totalCommitted(expenses: readonly { amount: string; status: string }[]): number {
  return expenses.filter((e) => COUNTED_STATUSES.has(e.status)).reduce((sum, e) => sum + Number(e.amount || 0), 0);
}
