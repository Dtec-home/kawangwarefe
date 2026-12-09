/** /admin/members/family-import (ADR-0026): import the parents-and-children list; approve second parents. */

"use client";

import { AdminLayout } from "@/components/layouts/admin-layout";
import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FamilyImportWorkspace } from "@/components/members/family/family-import-workspace";
import { ParentRequests } from "@/components/members/family/parent-requests";

export default function FamilyImportPage() {
  return (
    <AdminProtectedRoute requiredAccess="staff">
      <AdminLayout>
        <div className="space-y-6">
          <PageHeader
            title="Families"
            description="Link parents and their children from the church's list. Every match is reviewed before it is applied."
          />
          <Card>
            <CardHeader>
              <CardTitle>Second-parent requests</CardTitle>
              <CardDescription>A parent asked to add the child&apos;s other parent.</CardDescription>
            </CardHeader>
            <CardContent>
              <ParentRequests />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Import the family list</CardTitle>
            </CardHeader>
            <CardContent>
              <FamilyImportWorkspace />
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
