/** /admin/members/church-roll: who is a real church member, from the clerk's list. */

"use client";

import { useQuery } from "@apollo/client/react";

import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { ChurchRollWorkspace } from "@/components/members/church-roll/church-roll-workspace";
import { GivingByMembership } from "@/components/members/church-roll/giving-by-membership";
import { LookedUpReceiptsSwitch } from "@/components/members/church-roll/looked-up-receipts-switch";
import { MarkOnePerson } from "@/components/members/church-roll/mark-one-person";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { CHURCH_MEMBERSHIP_COUNTS } from "@/lib/graphql/church-roll";

function MarkMembers() {
  const { data, refetch } = useQuery(CHURCH_MEMBERSHIP_COUNTS, { fetchPolicy: "network-only" });
  const counts = data?.churchMembershipCounts;
  const changed = () => void refetch();
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>The clerk&apos;s list</CardTitle>
          <CardDescription>
            {counts
              ? `${counts.member} church members, ${counts.notMember} not members, ${counts.unchecked} not checked.`
              : "Loading…"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChurchRollWorkspace onChanged={changed} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Mark one person</CardTitle>
          <CardDescription>For corrections, without a list.</CardDescription>
        </CardHeader>
        <CardContent>
          <MarkOnePerson onChanged={changed} />
        </CardContent>
      </Card>
    </>
  );
}

function Sections() {
  const { isAdmin, isTreasurer } = useUserRole();
  return (
    <>
      {isAdmin && <MarkMembers />}
      <Card>
        <CardHeader>
          <CardTitle>Giving by church membership</CardTitle>
          <CardDescription>Leave the dates empty for all time.</CardDescription>
        </CardHeader>
        <CardContent>
          <GivingByMembership />
        </CardContent>
      </Card>
      {(isAdmin || isTreasurer) && (
        <Card>
          <CardHeader>
            <CardTitle>Receipts by SMS</CardTitle>
          </CardHeader>
          <CardContent>
            <LookedUpReceiptsSwitch />
          </CardContent>
        </Card>
      )}
    </>
  );
}

export default function ChurchRollPage() {
  return (
    <AdminProtectedRoute requiredAccess="staff">
      <AdminLayout>
        <div className="space-y-6">
          <PageHeader
            title="Church roll"
            description="Tell church members apart from people who only give. For audit: it changes nobody's giving or sign-in."
          />
          <Sections />
        </div>
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
