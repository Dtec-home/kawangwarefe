/**
 * The expenses list: a total, a status to look at, and 20 expenses at a time.
 * Each row opens the expense on its own screen, where the actions are.
 *
 * The status, filters and page are in the address, so coming back from an
 * expense returns to the same place in the list.
 */

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@apollo/client/react";
import { ChevronLeft, ChevronRight, Filter, Receipt } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { GET_EXPENSES, GET_EXPENSE_TOTALS } from "@/lib/graphql/expenses";
import { GET_CONTRIBUTION_CATEGORIES } from "@/lib/graphql/queries";
import { EXPENSE_STATUSES, formatExpenseDate, formatKes, totalCommitted, type Expense } from "./expense";
import { ExpenseStatusBadge } from "./expense-status-badge";

export const PAGE_SIZE = 20;
/** The most the server returns at once. */
const TOTALS_LIMIT = 500;

export function ExpenseList({ requestButton }: { requestButton?: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const status = params.get("status") ?? "";
  const fund = params.get("fund") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const page = Math.max(1, Math.trunc(Number(params.get("page"))) || 1);
  const filterCount = [fund, from, to].filter(Boolean).length;
  const [showFilters, setShowFilters] = useState(filterCount > 0);

  /** Any change but a page change goes back to the first page. */
  const update = (change: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    for (const [key, value] of Object.entries(change)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };
  const goToPage = (next: number) => {
    update({ page: next > 1 ? String(next) : "" });
    document.getElementById("expenses-list")?.scrollIntoView({ block: "start" });
  };

  const scope = { categoryId: fund || null, startDate: from || null, endDate: to || null };
  const { data: categoriesData } = useQuery<{ contributionCategories: { id: string; name: string }[] }>(GET_CONTRIBUTION_CATEGORIES);
  const { data: totalsData } = useQuery<{ expenses: Pick<Expense, "id" | "amount" | "status">[] }>(GET_EXPENSE_TOTALS, {
    variables: { ...scope, limit: TOTALS_LIMIT },
    fetchPolicy: "cache-and-network",
  });
  const { data, loading, error, refetch, startPolling, stopPolling } = useQuery<{ expenses: Expense[] }>(GET_EXPENSES, {
    // One more than a page, to know whether there is a next page.
    variables: { ...scope, status: status || null, limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE },
    fetchPolicy: "cache-and-network",
  });

  const all = totalsData?.expenses;
  const capped = (all?.length ?? 0) >= TOTALS_LIMIT;
  const shown = all?.filter((e) => !status || e.status === status);
  const count = (value: string) => (all && !capped ? all.filter((e) => !value || e.status === value).length : null);

  const loaded = data?.expenses ?? [];
  const expenses = loaded.slice(0, PAGE_SIZE);
  const hasNext = loaded.length > PAGE_SIZE;
  const sending = expenses.some((e) => e.status === "disbursing");

  // A KCB payout finishes on its own: keep looking until it does.
  useEffect(() => {
    if (sending) startPolling(4000);
    else stopPolling();
    return () => stopPolling();
  }, [sending, startPolling, stopPolling]);

  return (
    <div className="space-y-4">
      <div data-tour="expenses-summary">
        <p className="text-sm text-muted-foreground">Approved and paid{filterCount > 0 || status ? " (filtered)" : ""}</p>
        <p className="text-2xl font-bold" data-testid="expenses-total">{shown ? formatKes(totalCommitted(shown)) : "—"}</p>
        {capped && <p className="text-xs text-muted-foreground">Of the latest {TOTALS_LIMIT} expenses. Choose dates for an exact total.</p>}
      </div>

      <div className="space-y-3" data-tour="expenses-filters">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
          {[{ value: "", label: "All" }, ...EXPENSE_STATUSES].map((s) => {
            const n = count(s.value);
            return (
              <Button
                key={s.value}
                size="mobile-sm"
                variant={status === s.value ? "default" : "outline"}
                aria-pressed={status === s.value}
                onClick={() => update({ status: s.value })}
              >
                {s.label}
                {n !== null && <span className="tabular-nums">({n})</span>}
              </Button>
            );
          })}
          <Button size="mobile-sm" variant="ghost" aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}>
            <Filter aria-hidden="true" />
            Filters{filterCount > 0 ? ` (${filterCount})` : ""}
          </Button>
        </div>

        {showFilters && (
          <Card>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="filter-fund">Fund</Label>
                <Select value={fund || "all"} onValueChange={(v) => update({ fund: v === "all" ? "" : v })}>
                  <SelectTrigger id="filter-fund" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Funds</SelectItem>
                    {(categoriesData?.contributionCategories ?? []).map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="filter-start">From</Label>
                <Input id="filter-start" type="date" value={from} onChange={(e) => update({ from: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="filter-end">To</Label>
                <Input id="filter-end" type="date" value={to} onChange={(e) => update({ to: e.target.value })} />
              </div>
              {filterCount > 0 && (
                <Button
                  variant="outline"
                  size="mobile-sm"
                  className="justify-self-start"
                  onClick={() => update({ fund: "", from: "", to: "" })}
                >
                  Clear Filters
                </Button>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      <div id="expenses-list" className="scroll-mt-20" data-tour="expenses-table">
        {loading && !data ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-xl" />)}
          </div>
        ) : error && !data ? (
          <ErrorState title="We couldn't load this page" onRetry={() => refetch()} />
        ) : expenses.length === 0 ? (
          <Empty
            icon={Receipt}
            title="No expenses found"
            description={status || filterCount > 0 ? "Nothing matches what you chose above." : "Nothing has been requested yet."}
            action={requestButton}
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card" aria-label="Expenses">
            {expenses.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/admin/expenses/${e.id}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{e.payee}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {formatExpenseDate(e.expenseDate)} · {e.category?.name ?? "No fund"}
                    </p>
                    {e.description && <p className="hidden truncate text-sm text-muted-foreground sm:block">{e.description}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <p className="font-semibold tabular-nums">{formatKes(e.amount)}</p>
                    <ExpenseStatusBadge status={e.status} />
                  </div>
                  <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {(page > 1 || hasNext) && (
        <nav className="flex items-center justify-between gap-2" aria-label="Pages">
          <Button variant="outline" size="mobile-sm" disabled={page === 1} onClick={() => goToPage(page - 1)}>
            <ChevronLeft aria-hidden="true" />Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page}
            {shown && !capped ? ` of ${Math.max(page, Math.ceil(shown.length / PAGE_SIZE))}` : ""}
          </span>
          <Button variant="outline" size="mobile-sm" disabled={!hasNext} onClick={() => goToPage(page + 1)}>
            Next<ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  );
}
