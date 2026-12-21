/**
 * C2B Transactions Admin Page
 *
 * View and resolve unmatched Pay Bill (C2B) transactions from M-Pesa.
 * Resolution supports splitting the transaction amount across multiple
 * departments and purposes.
 */

"use client";

import { PHONE_QUERY, useMediaQuery } from "@/hooks/use-media-query";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";
import { useState } from "react";
import { useQuery, useLazyQuery, useMutation } from "@apollo/client/react";
import { ChildSplitPanel } from "@/components/family-giving/child-split-panel";
import { MemberSearch, type PickedMember } from "@/components/members/family/member-search";
import { childSplitInput, childSplitProblem, type ChildSplit } from "@/lib/family-giving/split";
import { AUTO_SPLIT, NO_PURPOSE, allocationIsValid, purposeChoice, purposeIdForApi } from "@/lib/c2b/allocation-rules";
import {
  GET_C2B_TRANSACTIONS,
  GET_C2B_TRANSACTION_STATS,
  GET_STALE_MPESA_TRANSACTIONS,
  RESOLVE_UNMATCHED_C2B,
} from "@/lib/graphql/c2b-queries";
import {
  GET_GIVING_CATEGORIES,
  GET_DEPARTMENT_PURPOSES,
} from "@/lib/graphql/queries";
import { AdminLayout } from "@/components/layouts/admin-layout";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DollarSign,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Filter,
  Smartphone,
  RefreshCw,
  Plus,
  Trash2,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { MaskedPhone } from "@/components/ui/masked-phone";
import { Empty } from "@/components/ui/empty";
import { PageHeader } from "@/components/ui/page-header";
import { FindMpesaPayment } from "@/components/c2b/find-mpesa-payment";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { StatusBadge, type StatusVariant } from "@/components/ui/status-badge";
import { ReplayTourButton } from "@/components/help/ReplayTourButton";
import { useTour } from "@/hooks/use-tour";
import { ADMIN_C2B_TRANSACTIONS_TOUR_CONFIG } from "@/lib/tours/configs/admin-c2b-transactions";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ErrorState } from "@/components/ui/error-state";

/* ── Types ───────────────────────────────────────────────────── */

interface C2BTransaction {
  id: string;
  transId: string;
  transTime: string;
  transAmount: string;
  billRefNumber: string;
  msisdn: string;
  customerName: string;
  firstName: string;
  middleName: string;
  lastName: string;
  status: "received" | "processed" | "unmatched" | "failed";
  matchedCategoryCode: string;
  matchMethod: string;
  createdAt: string;
}

interface Category {
  id: string;
  name: string;
  code: string;
  routingMode: string;
  hasAutoSplit?: boolean;
}

interface Purpose {
  id: string;
  name: string;
  code: string;
}

interface AllocationRow {
  rowId: string;
  categoryId: string;
  purposeId: string;
  amount: string;
  /** Giving for children (ADR-0026) */
  childSplit?: ChildSplit;
}

interface StaleMpesaTransaction {
  id: string;
  phoneNumber: string;
  amount: string;
  status: string;
  checkoutRequestId: string;
  merchantRequestId: string;
  mpesaReceiptNumber: string | null;
  transactionDate: string | null;
  resultDesc: string | null;
}

/* ── Helpers ─────────────────────────────────────────────────── */

function statusVariant(status: C2BTransaction["status"]): StatusVariant {
  const map: Record<C2BTransaction["status"], StatusVariant> = {
    received: "info",
    processed: "success",
    unmatched: "warning",
    failed: "destructive",
  };
  return map[status] ?? "neutral";
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtAmount(amount: string) {
  return `KES ${Number.parseFloat(amount).toLocaleString()}`;
}

function fmtMsisdn(msisdn: string) {
  if (!msisdn) return "—";
  return msisdn.length > 12 ? `${msisdn.slice(0, 8)}…` : msisdn;
}

function newRow(defaultAmount = ""): AllocationRow {
  return { rowId: crypto.randomUUID(), categoryId: "", purposeId: "", amount: defaultAmount };
}

/* ── AllocationRow sub-component ────────────────────────────── */

interface AllocationRowProps {
  row: AllocationRow;
  categories: Category[];
  canRemove: boolean;
  onChange: (patch: Partial<AllocationRow>) => void;
  onRemove: () => void;
}

function AllocationRowItem({
  row, categories, canRemove, onChange, onRemove,
}: AllocationRowProps) {
  const selectedCat = categories.find((c) => c.id === row.categoryId);
  const { show: needsPurpose, required: purposeRequired, autoSplit } = purposeChoice(selectedCat);

  const [fetchPurposes, { data: purposesData, loading: purposesLoading }] =
    useLazyQuery<{ departmentPurposes: Purpose[] }>(GET_DEPARTMENT_PURPOSES);

  const purposes = purposesData?.departmentPurposes ?? [];

  const handleCategoryChange = (catId: string) => {
    onChange({ categoryId: catId, purposeId: "" });
    const cat = categories.find((c) => c.id === catId);
    if (
      cat?.routingMode === "REQUIRES_PURPOSE" ||
      cat?.routingMode === "OPTIONAL_DETAILS"
    ) {
      fetchPurposes({ variables: { categoryId: catId } });
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_120px_auto] gap-2 items-start p-3 rounded-md border border-border bg-muted">
      {/* Department */}
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Department</Label>
        <Select value={row.categoryId} onValueChange={handleCategoryChange}>
          <SelectTrigger className="h-9" aria-label="Department">
            <SelectValue placeholder="Select department…" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>
                {cat.name}{" "}
                <span className="text-muted-foreground text-xs">({cat.code})</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Purpose */}
      <div className="space-y-1">
        <div className="flex items-center gap-1">
          <Label className="text-xs text-muted-foreground">
            Purpose{needsPurpose ? (purposeRequired ? "" : " (optional)") : ""}
          </Label>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                aria-label="Why does the Purpose field change?"
              >
                <Info className="h-3 w-3" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p className="max-w-64">
                Some departments require a purpose here, some make it
                optional, and others don&apos;t show it at all — it depends
                on how the department is configured.
              </p>
            </TooltipContent>
          </Tooltip>
        </div>
        {needsPurpose && row.categoryId ? (
          purposesLoading ? (
            <p className="text-xs text-muted-foreground pt-2">Loading…</p>
          ) : purposes.length > 0 ? (
            <Select
              value={row.purposeId || (autoSplit ? AUTO_SPLIT : purposeRequired ? "" : NO_PURPOSE)}
              onValueChange={(v) => onChange({ purposeId: v })}
            >
              <SelectTrigger className="h-9" aria-label="Purpose">
                <SelectValue placeholder="Select purpose…" />
              </SelectTrigger>
              <SelectContent>
                {autoSplit && (
                  <SelectItem value={AUTO_SPLIT}>Split automatically (as configured)</SelectItem>
                )}
                {!purposeRequired && !autoSplit && (
                  <SelectItem value={NO_PURPOSE}>— None —</SelectItem>
                )}
                {purposes.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}{" "}
                    <span className="text-muted-foreground text-xs">({p.code})</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-xs text-warning pt-2">No purposes configured.</p>
          )
        ) : null}
        {autoSplit && row.categoryId && (!row.purposeId || row.purposeId === AUTO_SPLIT) ? (
          <p className="text-xs text-muted-foreground" data-testid="auto-split-hint">
            The amount is divided across this department&apos;s purposes as configured.
          </p>
        ) : null}
        {needsPurpose && row.categoryId ? null : (
          <p className="text-xs text-muted-foreground pt-2 italic">
            {row.categoryId ? "Not required" : "Select department first"}
          </p>
        )}
      </div>

      {/* Amount */}
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Amount (KES)</Label>
        <Input
          type="number"
          min="0.01"
          step="0.01"
          className="h-9"
          value={row.amount}
          onChange={(e) => onChange({ amount: e.target.value })}
          placeholder="0.00"
        />
      </div>

      {/* Remove */}
      <div className="flex items-end justify-end pb-0.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-destructive hover:text-destructive hover:bg-destructive/12"
          onClick={onRemove}
          disabled={!canRemove}
          title="Remove row"
          aria-label="Remove row"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

/* ── Resolve Modal ────────────────────────────────────────────── */

interface ResolveModalProps {
  transaction: C2BTransaction;
  categories: Category[];
  onClose: () => void;
  onResolved: () => void;
}

function ResolveModal({ transaction, categories, onClose, onResolved }: ResolveModalProps) {
  const txAmount = parseFloat(transaction.transAmount);

  const [allocations, setAllocations] = useState<AllocationRow[]>([
    newRow(transaction.transAmount),
  ]);
  /** The member who paid, when the admin knows (otherwise the payer's phone decides). */
  const [payer, setPayer] = useState<PickedMember | null>(null);

  const updateRow = (rowId: string, patch: Partial<AllocationRow>) => {
    setAllocations((prev) =>
      prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r))
    );
  };

  const removeRow = (rowId: string) => {
    setAllocations((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const addRow = () => {
    const remaining = txAmount - allocatedTotal;
    setAllocations((prev) => [...prev, newRow(remaining > 0 ? remaining.toFixed(2) : "")]);
  };

  // Derived validation
  const allocatedTotal = allocations.reduce(
    (s, a) => s + (parseFloat(a.amount) || 0), 0
  );
  const diff = Math.abs(allocatedTotal - txAmount);
  const isExact = diff < 0.01;
  const isOver = allocatedTotal - txAmount > 0.005;

  const allRowsValid = allocations.every((a) =>
    allocationIsValid(a, categories.find((c) => c.id === a.categoryId)),
  );
  const splitProblem = allocations.map((a) => childSplitProblem(a.childSplit, a.amount)).find(Boolean) ?? null;

  const canResolve = isExact && allRowsValid && !splitProblem;

  const [resolveC2B, { loading }] = useMutation<{
    resolveUnmatchedC2b: { success: boolean; message: string };
  }>(RESOLVE_UNMATCHED_C2B, {
    onCompleted: (data) => {
      if (data.resolveUnmatchedC2b.success) {
        toast.success(data.resolveUnmatchedC2b.message || "Transaction resolved");
        onResolved();
        onClose();
      } else {
        toast.error(data.resolveUnmatchedC2b.message || "Resolution failed");
      }
    },
    onError: (err) => toast.error(err.message || "An error occurred"),
  });

  const handleResolve = () => {
    resolveC2B({
      variables: {
        transactionId: transaction.id,
        allocations: allocations.map((a) => ({
          categoryId: a.categoryId,
          amount: parseFloat(a.amount),
          purposeId: purposeIdForApi(a.purposeId),
          ...childSplitInput(payer ? a.childSplit : undefined),
        })),
        memberId: payer?.id ?? null,
      },
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-border shrink-0">
          <h2 className="text-lg font-semibold">Resolve Unmatched Transaction</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Split this payment across one or more departments. Amounts must total exactly{" "}
            <span className="font-medium">{fmtAmount(transaction.transAmount)}</span>.
          </p>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Transaction summary */}
          <div className="rounded-md bg-muted p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Trans ID</span>
              <span className="font-mono font-medium">{transaction.transId}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Customer</span>
              <span>{transaction.customerName || fmtMsisdn(transaction.msisdn)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Phone</span>
              <span className="font-mono" title={transaction.msisdn}>{fmtMsisdn(transaction.msisdn)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Reference</span>
              <span className="font-mono">{transaction.billRefNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Amount</span>
              <span className="font-semibold text-success">
                {fmtAmount(transaction.transAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Date</span>
              <span>{fmtDate(transaction.transTime)}</span>
            </div>
          </div>

          {/* Who paid (optional): needed to share a children's purpose between their children */}
          <div className="space-y-2">
            {payer ? (
              <div className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                <span>
                  Paid by <span className="font-medium">{payer.fullName}</span>
                  {payer.memberNumber ? ` (#${payer.memberNumber})` : ""}
                </span>
                <Button variant="ghost" size="sm" onClick={() => setPayer(null)}>
                  Change
                </Button>
              </div>
            ) : (
              <MemberSearch id="c2b-payer" label="Paid by (optional)" onPick={setPayer} />
            )}
          </div>

          {/* Allocation rows */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Allocations</Label>
              <Button variant="outline" size="sm" onClick={addRow} className="h-7 text-xs gap-1">
                <Plus className="h-3 w-3" /> Add row
              </Button>
            </div>

            {allocations.map((row) => (
              <AllocationRowItem
                key={row.rowId}
                row={row}
                categories={categories}
                canRemove={allocations.length > 1}
                onChange={(patch) => updateRow(row.rowId, patch)}
                onRemove={() => removeRow(row.rowId)}
              />
            ))}
            {payer &&
              allocations.map((row, index) =>
                row.categoryId ? (
                  <ChildSplitPanel
                    key={`split-${row.rowId}-${row.categoryId}-${row.purposeId ?? ""}`}
                    idPrefix={`c2b-split-${index}`}
                    purposeId={row.purposeId ? purposeIdForApi(row.purposeId) : null}
                    categoryId={row.categoryId}
                    amount={row.amount}
                    value={row.childSplit}
                    onChange={(childSplit) => updateRow(row.rowId, { childSplit })}
                    parentId={payer.id}
                    whose="their"
                  />
                ) : null
              )}
            {splitProblem && (
              <p role="alert" className="text-sm text-destructive">
                {splitProblem}
              </p>
            )}
          </div>

          {/* Budget bar */}
          <div
            className={`flex items-center justify-between rounded-md px-4 py-3 text-sm font-medium border ${
              isExact
                ? "bg-success/12 border-success/30 text-success"
                : isOver
                ? "bg-destructive/12 border-destructive/30 text-destructive"
                : "bg-warning/12 border-warning/30 text-warning"
            }`}
          >
            <span>
              Allocated:{" "}
              <span className="font-bold">
                KES {allocatedTotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </span>
            <span>
              {isExact ? (
                <span className="flex items-center gap-1">
                  <CheckCircle className="h-4 w-4" /> Exact match
                </span>
              ) : isOver ? (
                <span>
                  Over by KES{" "}
                  {(allocatedTotal - txAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              ) : (
                <span>
                  Remaining:{" "}
                  KES {(txAmount - allocatedTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-border flex gap-3 justify-end shrink-0">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleResolve} disabled={loading || !canResolve}>
            {loading ? "Resolving…" : `Resolve Transaction`}
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ── Main Page ────────────────────────────────────────────────── */

export default function C2BTransactionsPage() {
  const isPhone = useMediaQuery(PHONE_QUERY);
  const isNewLook = useUiLook().look === "new";
  const phoneCards = isPhone && isNewLook;
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [resolvingTx, setResolvingTx] = useState<C2BTransaction | null>(null);
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 50;

  const { start: startTour, isReady: isTourReady } = useTour({
    tourKey: "admin_c2b_transactions_v1",
    steps: ADMIN_C2B_TRANSACTIONS_TOUR_CONFIG.steps || [],
    autoStart: false,
  });

  const { data: categoriesData } = useQuery<{ contributionCategories: Category[] }>(
    GET_GIVING_CATEGORIES
  );
  const categories = categoriesData?.contributionCategories ?? [];

  const { data: statsData, refetch: refetchStats } = useQuery<{
    c2bTransactionStats: {
      totalAmount: string;
      totalCount: number;
      processedCount: number;
      unmatchedCount: number;
      failedCount: number;
    };
  }>(GET_C2B_TRANSACTION_STATS);
  const stats = statsData?.c2bTransactionStats;

  const {
    data,
    loading,
    error,
    refetch: refetchTx,
  } = useQuery<{
    c2bTransactions: { items: C2BTransaction[]; total: number; hasMore: boolean };
  }>(GET_C2B_TRANSACTIONS, {
    variables: {
      status: statusFilter !== "all" ? statusFilter : null,
      pagination: { limit: PAGE_SIZE, offset: page * PAGE_SIZE },
    },
  });

  const transactions = data?.c2bTransactions.items ?? [];
  const total = data?.c2bTransactions.total ?? 0;
  const hasMore = data?.c2bTransactions.hasMore ?? false;

  const { data: staleData, loading: staleLoading, refetch: refetchStale } = useQuery<{
    staleMpesaTransactions: StaleMpesaTransaction[];
  }>(GET_STALE_MPESA_TRANSACTIONS);
  const staleTransactions = staleData?.staleMpesaTransactions ?? [];

  const refetchAll = () => { refetchTx(); refetchStats(); refetchStale(); };
  const { isAdmin, isTreasurer } = useUserRole();
  const canRecover = isAdmin || isTreasurer;  // W1: findMpesaPayment is admin/treasurer
  const handleResolved = () => { setPage(0); refetchAll(); };

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div data-tour="c2b-header">
          <PageHeader
            title="M-Pesa payments"
            description="M-Pesa Pay Bill payments — review and resolve unmatched transactions"
            actions={
              <>
                {canRecover && <FindMpesaPayment onFound={refetchAll} />}
                <Button variant="outline" onClick={refetchAll}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh
                </Button>
                <ReplayTourButton onClick={() => startTour()} disabled={!isTourReady} />
              </>
            }
          />
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4" data-tour="c2b-stats">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Received</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{fmtAmount(stats.totalAmount)}</div>
                <p className="text-xs text-muted-foreground">{stats.totalCount} transactions</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Processed</CardTitle>
                <CheckCircle className="h-4 w-4 text-success" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-success">{stats.processedCount}</div>
                <p className="text-xs text-muted-foreground">Successfully matched</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Unmatched</CardTitle>
                <AlertTriangle className="h-4 w-4 text-warning" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-warning">{stats.unmatchedCount}</div>
                <p className="text-xs text-muted-foreground">Needs manual resolution</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Failed</CardTitle>
                <XCircle className="h-4 w-4 text-destructive" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-destructive">{stats.failedCount}</div>
                <p className="text-xs text-muted-foreground">Failed transactions</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Unmatched alert banner */}
        {stats && stats.unmatchedCount > 0 && (
          <div className="flex items-start gap-3 p-4 rounded-md bg-warning/12 border border-warning/30">
            <AlertTriangle className="h-5 w-5 text-warning mt-0.5 shrink-0" />
            <div>
              <p className="font-medium text-warning">
                {stats.unmatchedCount} unmatched transaction
                {stats.unmatchedCount !== 1 ? "s" : ""} need attention
              </p>
              <p className="text-sm text-warning/90 mt-0.5">
                These are Pay Bill payments where the account reference didn&apos;t match any
                department code. Resolve them by assigning the correct department(s).
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="ml-auto shrink-0 border-warning/40 text-warning hover:bg-warning/12"
              onClick={() => setStatusFilter("unmatched")}
            >
              View Unmatched
            </Button>
          </div>
        )}

        {/* Filters */}
        <Card data-tour="c2b-filters">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" /> Filters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-end gap-4">
              <div className="space-y-2 w-full sm:min-w-[180px] sm:w-auto">
                <Label htmlFor="status-filter">Status</Label>
                <Select
                  value={statusFilter}
                  onValueChange={(v) => { setStatusFilter(v); setPage(0); }}
                >
                  <SelectTrigger id="status-filter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Statuses</SelectItem>
                    <SelectItem value="received">Received</SelectItem>
                    <SelectItem value="processed">Processed</SelectItem>
                    <SelectItem value="unmatched">Unmatched</SelectItem>
                    <SelectItem value="failed">Failed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" onClick={() => { setStatusFilter("all"); setPage(0); }}>
                Clear
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Transactions Table */}
        <Card data-tour="c2b-table">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" /> Pay Bill Transactions
            </CardTitle>
            <CardDescription>
              {total} transaction{total !== 1 ? "s" : ""} found
              {statusFilter !== "all" && ` · filtered by: ${statusFilter}`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading && (
              <div className="space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full rounded-xl" />
                ))}
              </div>
            )}
            {error && (
              <ErrorState title="We couldn't load this page" onRetry={() => refetchTx()} />
            )}
            {!loading && !error && transactions.length === 0 && (
              <Empty
                icon={Smartphone}
                title="No transactions found"
                description="Pay Bill payments will appear here once received. Try adjusting the status filter."
              />
            )}

            {!loading && !error && transactions.length > 0 && (
              <>
                {/* Mobile card view */}
                <div className="space-y-3 md:hidden">
                  {transactions.map((tx) => (
                    <div key={tx.id} className="border border-border rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{fmtAmount(tx.transAmount)}</span>
                        <StatusBadge variant={statusVariant(tx.status)}>{tx.status}</StatusBadge>
                      </div>
                      <div className="text-sm font-medium">
                        {tx.customerName || (
                          <span className="text-muted-foreground italic">Unknown</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="font-mono" title={tx.msisdn}>{fmtMsisdn(tx.msisdn)}</span>
                        <span>{fmtDate(tx.transTime)}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span className="font-mono">{tx.transId}</span>
                        {tx.billRefNumber && (
                          <span>Ref: <span className="font-mono">{tx.billRefNumber}</span></span>
                        )}
                      </div>
                      {tx.matchedCategoryCode && (
                        <div className="text-xs">
                          <span className="font-mono bg-muted px-1.5 py-0.5 rounded">
                            {tx.matchedCategoryCode}
                          </span>
                        </div>
                      )}
                      {tx.status === "unmatched" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full text-warning border-warning/40 hover:bg-warning/12"
                          onClick={() => setResolvingTx(tx)}
                        >
                          Resolve
                        </Button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Desktop table view */}
                <div className="overflow-x-auto hidden md:block">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-3 font-medium">Date</th>
                        <th className="text-left p-3 font-medium">Trans ID</th>
                        <th className="text-left p-3 font-medium">Customer</th>
                        <th className="text-left p-3 font-medium">Phone</th>
                        <th className="text-left p-3 font-medium">Reference</th>
                        <th className="text-right p-3 font-medium">Amount</th>
                        <th className="text-center p-3 font-medium">Status</th>
                        <th className="text-left p-3 font-medium">Department</th>
                        <th className="text-center p-3 font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map((tx) => (
                        <tr key={tx.id} className="border-b hover:bg-muted/60">
                          <td className="p-3 whitespace-nowrap">{fmtDate(tx.transTime)}</td>
                          <td className="p-3 font-mono text-xs">{tx.transId}</td>
                          <td className="p-3">
                            {tx.customerName || (
                              <span className="text-muted-foreground italic">Unknown</span>
                            )}
                          </td>
                          <td className="p-3 font-mono" title={tx.msisdn}>{fmtMsisdn(tx.msisdn)}</td>
                          <td className="p-3 font-mono text-xs">
                            {tx.billRefNumber || <span className="text-muted-foreground">—</span>}
                          </td>
                          <td className="p-3 text-right font-semibold">
                            {fmtAmount(tx.transAmount)}
                          </td>
                          <td className="p-3 text-center">
                            <StatusBadge variant={statusVariant(tx.status)}>{tx.status}</StatusBadge>
                          </td>
                          <td className="p-3 text-xs">
                            {tx.matchedCategoryCode ? (
                              <span className="font-mono bg-muted px-1.5 py-0.5 rounded">
                                {tx.matchedCategoryCode}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                            {tx.matchMethod && tx.matchMethod !== "manual" && (
                              <span className="ml-1 text-xs text-muted-foreground">
                                ({tx.matchMethod})
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            {tx.status === "unmatched" ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-warning border-warning/40 hover:bg-warning/12"
                                onClick={() => setResolvingTx(tx)}
                              >
                                Resolve
                              </Button>
                            ) : (
                              <span className="text-muted-foreground text-xs">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of {total}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                      Previous
                    </Button>
                    <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => setPage((p) => p + 1)}>
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Stale STK transactions — needs manual review */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" /> Stale STK Transactions
            </CardTitle>
            <CardDescription>
              STK Push payments still &quot;pending&quot; 24h after the customer was
              prompted — Safaricom&apos;s status was never confirmed and the automatic
              sweep has given up. Look these up directly with Safaricom, or write them off.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {staleLoading && (
              <div className="space-y-3">
                {Array.from({ length: 2 }).map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full rounded-xl" />
                ))}
              </div>
            )}
            {!staleLoading && staleTransactions.length === 0 && (
              <Empty
                icon={CheckCircle}
                title="Nothing needs review"
                description="No STK transactions have gone stale."
              />
            )}
            {!staleLoading && staleTransactions.length > 0 && phoneCards && (
              // S6: one card per request on a phone in the new look, no sideways scroll.
              <ul aria-label="Stale requests" className="space-y-2">
                {staleTransactions.map((tx) => (
                  <li key={tx.id} data-testid={`stale-card-${tx.id}`} className="rounded-md border p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <MaskedPhone phone={tx.phoneNumber} />
                      <span className="font-semibold">{fmtAmount(tx.amount)}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{tx.resultDesc || "—"}</p>
                    <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{tx.checkoutRequestId}</p>
                  </li>
                ))}
              </ul>
            )}
            {!staleLoading && staleTransactions.length > 0 && !phoneCards && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-3 font-medium">Phone</th>
                      <th className="text-right p-3 font-medium">Amount</th>
                      <th className="text-left p-3 font-medium">Checkout Request ID</th>
                      <th className="text-left p-3 font-medium">Last Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staleTransactions.map((tx) => (
                      <tr key={tx.id} className="border-b hover:bg-muted/60">
                        <td className="p-3"><MaskedPhone phone={tx.phoneNumber} /></td>
                        <td className="p-3 text-right font-semibold">{fmtAmount(tx.amount)}</td>
                        <td className="p-3 font-mono text-xs">{tx.checkoutRequestId}</td>
                        <td className="p-3 text-xs text-muted-foreground">
                          {tx.resultDesc || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {resolvingTx && (
        <ResolveModal
          transaction={resolvingTx}
          categories={categories}
          onClose={() => setResolvingTx(null)}
          onResolved={handleResolved}
        />
      )}
    </AdminLayout>
  );
}
