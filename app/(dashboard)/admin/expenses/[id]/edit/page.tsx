/** /admin/expenses/[id]/edit: change a request that is still waiting for approval. */

"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@apollo/client/react";
import { Receipt } from "lucide-react";

import type { Expense } from "@/components/expenses/expense";
import { ExpenseForm } from "@/components/expenses/expense-form";
import { ExpensePageFrame } from "@/components/expenses/expense-page-frame";
import { Empty } from "@/components/ui/empty";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { GET_EXPENSE } from "@/lib/graphql/expenses";

export default function EditExpensePage() {
  const { id } = useParams<{ id: string }>();
  // Always the server's copy: the form starts from it.
  const { data, loading, error, refetch } = useQuery<{ expense: Expense | null }>(GET_EXPENSE, {
    variables: { id },
    fetchPolicy: "network-only",
  });
  const expense = data?.expense;

  return (
    <ExpensePageFrame backHref={`/admin/expenses/${id}`} backLabel="Back to the expense" title="Edit Expense Request">
      {expense?.status === "pending" ? (
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
          <ExpenseForm expense={expense} />
        </Suspense>
      ) : loading ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : error ? (
        <ErrorState title="We couldn't load this expense" onRetry={() => refetch()} />
      ) : (
        <Empty icon={Receipt} title="This expense can't be edited" description="Only a request still waiting for approval can be changed." />
      )}
    </ExpensePageFrame>
  );
}
