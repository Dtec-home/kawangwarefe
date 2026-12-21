/**
 * /history — my giving history (UI revamp S4, US-D1): the "History" tab of the
 * member bottom bar. The same list as on the dashboard, with more rows.
 */

"use client";

import { useQuery } from "@apollo/client/react";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { MemberLayout } from "@/components/layouts/member-layout";
import { ContributionHistory, type Contribution } from "@/components/member/contribution-history";
import { PageHeader } from "@/components/ui/page-header";
import { useAuth } from "@/lib/auth/auth-context";
import { GET_MY_CONTRIBUTIONS } from "@/lib/graphql/queries";

const HISTORY_LIMIT = 200;

function History() {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useQuery<{ myContributions: Contribution[] }>(GET_MY_CONTRIBUTIONS, {
    variables: { phoneNumber: user?.phoneNumber, limit: HISTORY_LIMIT },
    skip: !user?.phoneNumber,
  });
  return (
    <div className="space-y-6">
      <PageHeader title="Giving history" description="Everything you have given, newest first." />
      <ContributionHistory contributions={data?.myContributions ?? []} loading={loading} error={error} onRetry={() => refetch()} />
    </div>
  );
}

export default function HistoryPage() {
  return (
    <ProtectedRoute>
      <MemberLayout>
        <History />
      </MemberLayout>
    </ProtectedRoute>
  );
}
