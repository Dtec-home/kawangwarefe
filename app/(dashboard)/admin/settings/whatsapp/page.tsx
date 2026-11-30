/**
 * /admin/settings/whatsapp — link the church WhatsApp number from the app
 * (REPORTS_STATEMENT_WHATSAPP S5, ADR-0022). Admins only: the QR code is a
 * login credential, and the server refuses everyone else
 * (`api_schema/whatsapp_session_api.py`).
 */

"use client";

import { ShieldAlert } from "lucide-react";

import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { WhatsAppSessionScreen } from "@/components/whatsapp/whatsapp-session-screen";
import { useUserRole } from "@/lib/hooks/use-user-role";

function AdminsOnly() {
  const { isAdmin, loading } = useUserRole();
  if (loading) return <Skeleton className="h-96 w-full" />;
  if (!isAdmin) {
    return (
      <Empty
        icon={ShieldAlert}
        title="Only admins link the church WhatsApp"
        description="Ask a church admin to link or relink the WhatsApp number."
      />
    );
  }
  return <WhatsAppSessionScreen />;
}

export default function WhatsAppSettingsPage() {
  return (
    <AdminProtectedRoute requiredAccess="staff">
      <AdminLayout>
        <AdminsOnly />
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
