/**
 * Member Dashboard Page
 * Sprint 2: Authentication & Member Dashboard
 *
 * Shows contribution history, summary cards, and charts
 */

"use client";

import { ProtectedRoute } from "@/components/auth/protected-route";
import { MemberLayout } from "@/components/layouts/member-layout";
import { OnboardingCarousel } from "@/components/onboarding/OnboardingCarousel";
import { useOnboarding } from "@/lib/hooks/use-onboarding";
import { ReplayTourButton } from "@/components/help/ReplayTourButton";
import { useAuth } from "@/lib/auth/auth-context";
import { useQuery } from "@apollo/client/react";
import { GET_MY_CONTRIBUTIONS } from "@/lib/graphql/queries";
import { ContributionHistory, groupContributions, type Contribution } from "@/components/member/contribution-history";
import { GET_DASHBOARD_STATS } from "@/lib/graphql/admin-queries";
import { useMyCategoryAdminRoles } from "@/lib/hooks/use-category-admin";
import { useUserRole } from "@/lib/hooks/use-user-role";
import { useTour } from "@/hooks/use-tour";
import { WELCOME_TOUR_CONFIG } from "@/lib/tours/tour-configs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { Button } from "@/components/ui/button";
import { TrendingUp, DollarSign, Calendar, Shield, FolderKey } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

interface ContributionsData {
  myContributions: Contribution[];
}

interface DashboardStatsData {
  dashboardStats: {
    todayTotal: string;
  };
}

function DashboardContent() {
  const router = useRouter();
  const { user } = useAuth();
  const { start: startWelcomeTour, isReady, isCompleted: welcomeTourDone } = useTour({
    tourKey: "welcome_tour",
    steps: WELCOME_TOUR_CONFIG.steps || [],
    autoStart: false,
  });
  // First-run sequencing: the onboarding carousel must be dismissed/completed
  // before the driver.js welcome tour auto-starts, so members never see both
  // at once. `onboardingComplete` covers "already dismissed on a prior
  // visit" (backend-synced); `onboardingJustFinished` covers "dismissed just
  // now, in this render" via the carousel's onComplete callback.
  const { isComplete: onboardingComplete } = useOnboarding();
  const [onboardingJustFinished, setOnboardingJustFinished] = useState(false);
  const onboardingDismissed = onboardingComplete || onboardingJustFinished;

  const { data, loading, error, refetch } = useQuery<ContributionsData>(GET_MY_CONTRIBUTIONS, {
    variables: {
      phoneNumber: user?.phoneNumber,
      limit: 50,
    },
    skip: !user?.phoneNumber,
  });

  // Check if user has admin/staff access by trying to query dashboard stats
  const { data: adminCheck } = useQuery<DashboardStatsData>(GET_DASHBOARD_STATS, {
    errorPolicy: "ignore", // Ignore permission errors
  });

  const isStaff = !!adminCheck?.dashboardStats;

  // Get category admin roles
  const { roles: categoryAdminRoles, isAnyCategoryAdmin } = useMyCategoryAdminRoles();

  // Check if user has content admin role
  const { isContentAdmin, isRecorder } = useUserRole();

  // Calculate contributions early for useEffect dependency
  const contributions = data?.myContributions || [];

  // Auto-start welcome tour for new users — but only after the onboarding
  // carousel has been dismissed/completed, so the two first-run overlays
  // never fire simultaneously (carousel first, then the element tour).
  useEffect(() => {
    if (isReady && !welcomeTourDone && onboardingDismissed && contributions.length === 0) {
      // Auto-start once for new users with no contributions; never again
      // after they finished or closed it (it used to return on every visit).
      const timer = setTimeout(() => {
        startWelcomeTour();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isReady, welcomeTourDone, onboardingDismissed, contributions.length, startWelcomeTour]);

  const contributionGroups = useMemo(() => groupContributions(contributions), [contributions]);

  // Stats calculated on groups to avoid double-counting split sub-contributions
  const completedGroups = contributionGroups.filter((g) => g.representative.status === "completed");
  const totalContributions = completedGroups.reduce((sum, g) => sum + g.totalAmount, 0);

  const thisMonth = new Date();
  const monthlyContributions = completedGroups
    .filter((g) => {
      const date = g.representative.transactionDate ? new Date(g.representative.transactionDate) : null;
      if (!date) return false;
      return (
        date.getMonth() === thisMonth.getMonth() &&
        date.getFullYear() === thisMonth.getFullYear()
      );
    })
    .reduce((sum, g) => sum + g.totalAmount, 0);

  const completedCount = completedGroups.length;

  return (
    <ProtectedRoute>
      <MemberLayout>
        {/* First-run intro overlay; self-gates via the backend-synced
            onboarding_carousel_v1 tutorial state so it renders at most once
            per member. onComplete flips the local gate immediately so the
            welcome tour below can start right after, not simultaneously. */}
        <OnboardingCarousel onComplete={() => setOnboardingJustFinished(true)} />
        <div className="-m-4 sm:-m-6 lg:-m-8 min-h-full bg-gradient-to-br from-muted to-muted/60">
          {/* Header */}
          <header data-tour="dashboard-header" className="bg-card border-b border-border">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h1 className="text-2xl font-bold">My Dashboard</h1>
                  <p className="text-sm text-muted-foreground">Welcome, {user?.fullName}</p>
                </div>
                <ReplayTourButton
                  onClick={() => startWelcomeTour()}
                  disabled={!isReady}
                  className="self-start"
                />
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-20 md:pb-8">
        <Card data-tour="dashboard-snapshot" className="mb-6 border-primary/20 bg-card/80 backdrop-blur">
          <CardContent className="p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                  Your Giving Snapshot
                </p>
                <h2 className="text-lg font-semibold">View total contributions and breakdown</h2>
                <p className="text-sm text-muted-foreground">
                  Tap to see your full totals by department, purpose, and group.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {/* S7: giving is the main thing a member does here. */}
                <Button variant="default" onClick={() => router.push("/contribute")}>
                  Give Now
                </Button>
                <Button variant="outline" onClick={() => router.push("/profile#contribution-totals")}>
                  View Totals
                </Button>
                {isRecorder && (
                  <Button variant="outline" onClick={() => router.push("/record")}>
                    Record giving
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Summary Cards — compact density (W6.2) so key stats fit above the fold */}
        <div data-tour="dashboard-stats" className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-6">
          <StatCard
            compact
            color="teal"
            icon={DollarSign}
            title="Total Contributions"
            value={`KES ${totalContributions.toLocaleString()}`}
            subtitle={`${completedCount} completed transactions`}
          />
          <StatCard
            compact
            color="blue"
            icon={Calendar}
            title="This Month"
            value={`KES ${monthlyContributions.toLocaleString()}`}
            subtitle={thisMonth.toLocaleString("default", { month: "long", year: "numeric" })}
          />
          <StatCard
            compact
            color="emerald"
            icon={TrendingUp}
            title="Status"
            value="Active"
            subtitle={`Member since ${new Date().getFullYear()}`}
          />
        </div>

        {/* Department Admin Roles */}
        {isAnyCategoryAdmin && (
          <Card className="mb-8 border-info/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderKey className="h-5 w-5 text-info" />
                Your Department Admin Roles
              </CardTitle>
              <CardDescription>
                You have admin privileges for the following contribution departments
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {categoryAdminRoles.map((role) => (
                  <div
                    key={role.id}
                    className="inline-flex items-center gap-2 px-3 py-2 bg-info/12 border border-info/30 rounded-lg"
                  >
                    <Shield className="h-4 w-4 text-info" />
                    <div>
                      <p className="font-medium text-sm">{role.category.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Since {new Date(role.assignedAt).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-sm text-muted-foreground mt-4">
                As a department admin, you can view and manage contributions for your assigned departments.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Contribution History */}
        <ContributionHistory contributions={contributions} loading={loading} error={error} onRetry={() => refetch()} />
          </main>
        </div>
      </MemberLayout>
    </ProtectedRoute>
  );
}

export default function DashboardPage() {
  return <DashboardContent />;
}
