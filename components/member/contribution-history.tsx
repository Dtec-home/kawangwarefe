"use client";

/**
 * A member's giving history (UI revamp S4): one list, used on the dashboard
 * and on /history. Split payments (one M-Pesa payment for several purposes)
 * are grouped and open to show each part.
 */

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Receipt } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, statusToVariant } from "@/components/ui/status-badge";
import Link from "next/link";

/** S7: the status in plain words, as the member would say it. */
export function giftStatusLabel(status: string): string {
  switch (status.toLowerCase()) {
    case "completed":
      return "Received";
    case "pending":
      return "Waiting for M-Pesa";
    case "failed":
      return "Not paid";
    case "cancelled":
      return "Cancelled";
    default:
      return status.charAt(0).toUpperCase() + status.slice(1);
  }
}

/** The church receipt of a gift (one payment may hold several lines; they share it or each has one). */
function receiptOf(group: { contributions: { receiptNumber?: string | null }[] }): string | null {
  return group.contributions.map((c) => c.receiptNumber).find((n): n is string => !!n) ?? null;
}

function ReceiptLink({ number }: { number: string | null }) {
  if (!number) return null;
  return (
    <Link
      href={`/receipts/${encodeURIComponent(number)}`}
      onClick={(event) => event.stopPropagation()}
      className="font-sans text-primary underline-offset-2 hover:underline"
    >
      View receipt
    </Link>
  );
}
import { ErrorState } from "@/components/ui/error-state";

export interface Contribution {
  id: string;
  amount: string;
  status: string;
  transactionDate: string | null;
  contributionGroupId: string | null;
  /** The church receipt (YYYYMMDD-NNNN), once issued. */
  receiptNumber?: string | null;
  purposeName: string | null;
  routedGroupName: string | null;
  /** ADR-0026: paid by me for my child */
  forChild?: boolean;
  member?: { fullName: string };
  category: {
    id: string;
    name: string;
    code: string;
  };
  mpesaTransaction: {
    id: string;
    mpesaReceiptNumber: string | null;
    status: string;
  } | null;
}

export interface ContributionGroup {
  groupId: string;
  contributions: Contribution[];
  totalAmount: number;
  isSplit: boolean;
  isMultiCategory: boolean;
  representative: Contribution;
}

function groupCategoryLabel(group: ContributionGroup): string {
  if (!group.isMultiCategory) return group.representative.category.name;
  const unique = Array.from(
    new Map(group.contributions.map(c => [c.category.id, c.category])).values()
  );
  const names = unique.slice(0, 2).map(c => c.name).join(' + ');
  const suffix = unique.length > 2 ? ` +${unique.length - 2}` : '';
  return names + suffix;
}

/** Groups the parts of one payment (same contributionGroupId) together. */
export function groupContributions(contributions: Contribution[]): ContributionGroup[] {
  const groupMap = new Map<string, Contribution[]>();
  for (const c of contributions) {
    const key = c.contributionGroupId || c.id;
    const existing = groupMap.get(key);
    if (existing) existing.push(c);
    else groupMap.set(key, [c]);
  }
  return Array.from(groupMap.entries()).map(([groupId, items]) => {
    const uniqueCategoryIds = new Set(items.map((c) => c.category.id));
    return {
      groupId,
      contributions: items,
      totalAmount: items.reduce((sum, c) => sum + Number.parseFloat(c.amount), 0),
      isSplit: items.length > 1,
      isMultiCategory: uniqueCategoryIds.size > 1,
      representative: items[0],
    };
  });
}

export function ContributionHistory({
  contributions,
  loading,
  error,
  onRetry,
}: {
  contributions: Contribution[];
  loading: boolean;
  error?: { message: string } | null;
  /** "Try again" after a failed load. */
  onRetry?: () => unknown;
}) {
  const router = useRouter();
  const contributionGroups = React.useMemo(() => groupContributions(contributions), [contributions]);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contribution History</CardTitle>
        <CardDescription>
          View all your past contributions and their status
        </CardDescription>
      </CardHeader>
      <CardContent data-tour="dashboard-history">
        {loading && (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        )}

        {error && (
          <ErrorState title="We couldn't load your giving" onRetry={onRetry} />
        )}

        {!loading && !error && contributions.length === 0 && (
          <Empty
            icon={Receipt}
            title="No contributions yet"
            description="Your contributions will appear here once you make your first one."
            action={
              <Button onClick={() => router.push("/contribute")}>
                Make Your First Contribution
              </Button>
            }
          />
        )}

        {!loading && !error && contributions.length > 0 && (
          <>
          {/* Mobile card view */}
          <div className="space-y-3 md:hidden">
            {contributionGroups.map((group) => {
              const rep = group.representative;
              const isExpanded = expandedGroups.has(group.groupId);
              return (
                <div key={group.groupId} className="border rounded-lg overflow-hidden">
                  <div
                    className={`p-3 space-y-2 ${group.isSplit ? "cursor-pointer" : ""}`}
                    onClick={() => group.isSplit && toggleGroup(group.groupId)}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        KES {group.totalAmount.toLocaleString()}
                      </span>
                      <div className="flex items-center gap-2">
                        <StatusBadge variant={statusToVariant(rep.status)}>
                          {giftStatusLabel(rep.status)}
                        </StatusBadge>
                        {group.isSplit && (
                          isExpanded
                            ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            : <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>
                        {groupCategoryLabel(group)}
                        {group.isSplit && (
                          <span className="ml-1 text-xs text-primary">
                            ({group.contributions.length} purposes)
                          </span>
                        )}
                      </span>
                      <span>
                        {rep.transactionDate
                          ? new Date(rep.transactionDate).toLocaleDateString()
                          : "Pending"}
                      </span>
                    </div>
                    {(rep.mpesaTransaction?.mpesaReceiptNumber || receiptOf(group)) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        {rep.mpesaTransaction?.mpesaReceiptNumber && (
                          <span className="font-mono">M-Pesa {rep.mpesaTransaction.mpesaReceiptNumber}</span>
                        )}
                        <ReceiptLink number={receiptOf(group)} />
                      </div>
                    )}
                  </div>
                  {group.isSplit && isExpanded && (
                    <div className="border-t bg-muted divide-y divide-border">
                      {group.contributions.map((c) => (
                        <div key={c.id} className="flex items-center justify-between px-4 py-2 text-sm">
                          <span className="text-muted-foreground">
                            {c.purposeName || c.category.name}
                            {c.forChild && c.member ? ` · for ${c.member.fullName.split(" ")[0]}` : ""}
                          </span>
                          <span className="font-medium">
                            KES {Number.parseFloat(c.amount).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop table view */}
          <div className="overflow-x-auto hidden md:block">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2 font-medium">Date</th>
                  <th className="text-left p-2 font-medium">Department</th>
                  <th className="text-right p-2 font-medium">Amount</th>
                  <th className="text-center p-2 font-medium">Status</th>
                  <th className="text-left p-2 font-medium">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {contributionGroups.map((group) => {
                  const rep = group.representative;
                  const isExpanded = expandedGroups.has(group.groupId);
                  return (
                    <React.Fragment key={group.groupId}>
                      <tr
                        className={`border-b hover:bg-muted/60 ${group.isSplit ? "cursor-pointer" : ""}`}
                        onClick={() => group.isSplit && toggleGroup(group.groupId)}
                      >
                        <td className="p-2 text-sm">
                          {rep.transactionDate
                            ? new Date(rep.transactionDate).toLocaleDateString()
                            : "Pending"}
                        </td>
                        <td className="p-2 text-sm">
                          <span>{groupCategoryLabel(group)}</span>
                          {group.isSplit && (
                            <span className="ml-1 text-xs text-primary">
                              ({group.contributions.length} purposes)
                            </span>
                          )}
                        </td>
                        <td className="p-2 text-sm text-right font-semibold">
                          KES {group.totalAmount.toLocaleString()}
                        </td>
                        <td className="p-2 text-center">
                          <StatusBadge variant={statusToVariant(rep.status)}>
                            {giftStatusLabel(rep.status)}
                          </StatusBadge>
                        </td>
                        <td className="p-2 text-sm font-mono">
                          <div className="flex items-center gap-2">
                            {rep.mpesaTransaction?.mpesaReceiptNumber || "-"}
                            <ReceiptLink number={receiptOf(group)} />
                            {group.isSplit && (
                              isExpanded
                                ? <ChevronDown className="h-3 w-3 text-muted-foreground" />
                                : <ChevronRight className="h-3 w-3 text-muted-foreground" />
                            )}
                          </div>
                        </td>
                      </tr>
                      {group.isSplit && isExpanded && group.contributions.map((c) => (
                        <tr key={c.id} className="border-b bg-muted">
                          <td className="p-2 text-sm text-muted-foreground pl-6" />
                          <td className="p-2 text-sm text-muted-foreground pl-6">
                            ↳ {c.purposeName || c.category.name}
                            {c.forChild && c.member ? ` · for ${c.member.fullName.split(" ")[0]}` : ""}
                          </td>
                          <td className="p-2 text-sm text-right text-muted-foreground">
                            KES {Number.parseFloat(c.amount).toLocaleString()}
                          </td>
                          <td />
                          <td />
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
