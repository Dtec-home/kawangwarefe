/** /admin/expenses/new: request an expense, or record one already spent. */

"use client";

import { Suspense } from "react";

import { ExpenseForm } from "@/components/expenses/expense-form";
import { ExpensePageFrame } from "@/components/expenses/expense-page-frame";
import { Skeleton } from "@/components/ui/skeleton";

export default function NewExpensePage() {
  return (
    <ExpensePageFrame backHref="/admin/expenses" backLabel="All expenses" title="New Expense Request">
      <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
        <ExpenseForm />
      </Suspense>
    </ExpensePageFrame>
  );
}
