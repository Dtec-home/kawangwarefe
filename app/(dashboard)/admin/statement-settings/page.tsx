/**
 * Cash statement settings (REPORTS_STATEMENT_WHATSAPP S2/S4).
 *
 * Staff can open the page (linked from Reports → Exports → Cash Statement);
 * only the treasurer or an admin can change anything, and the backend
 * enforces that too.
 */

"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { ColumnOrderCard, LcbPurposeCard } from "@/components/treasury/statement-settings";
import { useUserRole } from "@/lib/hooks/use-user-role";

function StatementSettingsContent() {
  const { canManageBooks } = useUserRole();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Cash statement settings"
        description="How the treasurer's cash statement is laid out. Every PDF and Excel export uses these settings."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/admin/reports?mode=exports">
              <ArrowLeft className="mr-1 h-4 w-4" aria-hidden />
              Back to exports
            </Link>
          </Button>
        }
      />
      <LcbPurposeCard canEdit={canManageBooks} />
      <ColumnOrderCard canEdit={canManageBooks} />
    </div>
  );
}

export default function StatementSettingsPage() {
  return (
    <AdminProtectedRoute requiredAccess="staff">
      <AdminLayout>
        <StatementSettingsContent />
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
