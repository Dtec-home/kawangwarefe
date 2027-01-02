/** /admin/expenses/[id]: one expense and what can be done with it. */

"use client";

import { useParams } from "next/navigation";

import { ExpenseDetail } from "@/components/expenses/expense-detail";
import { ExpensePageFrame } from "@/components/expenses/expense-page-frame";

export default function ExpensePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ExpensePageFrame backHref="/admin/expenses" backLabel="All expenses" title="Expense">
      <ExpenseDetail id={id} />
    </ExpensePageFrame>
  );
}
