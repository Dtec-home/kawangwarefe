/** /admin/expenses: the list. Requesting, viewing and editing each have their own screen. */

"use client";

import { Suspense } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";

import { ExpenseList } from "@/components/expenses/expense-list";
import { ReplayTourButton } from "@/components/help/ReplayTourButton";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useTour } from "@/hooks/use-tour";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { ADMIN_EXPENSES_TOUR_CONFIG } from "@/lib/tours/configs/admin-expenses";

export default function ExpensesPage() {
  const { isStaff, isCategoryAdmin } = useUserRole();
  const { start: startTour, isReady: isTourReady } = useTour({
    tourKey: "admin_expenses_v1",
    steps: ADMIN_EXPENSES_TOUR_CONFIG.steps || [],
    autoStart: false,
  });

  const requestButton =
    isStaff || isCategoryAdmin ? (
      <Button size="mobile" asChild>
        <Link href="/admin/expenses/new"><Plus aria-hidden="true" />Request Expense</Link>
      </Button>
    ) : undefined;

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div data-tour="expenses-header">
          <PageHeader
            className="flex-col sm:flex-row"
            title="Expenses"
            description="Request, approve and pay money out of church funds"
            actions={
              <>
                {requestButton}
                <ReplayTourButton onClick={() => startTour()} disabled={!isTourReady} />
              </>
            }
          />
        </div>
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-xl" />}>
          <ExpenseList requestButton={requestButton} />
        </Suspense>
      </div>
    </AdminLayout>
  );
}
