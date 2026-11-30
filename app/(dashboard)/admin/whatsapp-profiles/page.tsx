/**
 * /admin/whatsapp-profiles — WhatsApp post profiles (S6, ADR-0020).
 *
 * Staff and department admins (anyone who may run campaigns). The server
 * decides who may create or change which profile.
 */

"use client";

import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { PostProfilesScreen } from "@/components/whatsapp-posts/profiles/post-profiles-screen";

export default function WhatsAppProfilesPage() {
  return (
    <AdminProtectedRoute requiredAccess="category-admin">
      <AdminLayout>
        <PostProfilesScreen />
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
