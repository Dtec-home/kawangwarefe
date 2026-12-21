/**
 * Contribution Confirmation Page
 * Sprint 1: MVP - Core Payment Flow
 *
 * Shows payment confirmation details after successful STK Push.
 * Supports two modes:
 *  1. Single-category: ?id=<contributionId>   (uses GET_CONTRIBUTION query)
 *  2. Multi-category:  ?checkoutRequestId=<id> (uses GET_CONTRIBUTIONS_BY_CHECKOUT_ID query)
 */

"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ConfirmationCampaignShare } from "@/components/campaigns/public/confirmation-campaign-share";
import { useQuery, useMutation } from "@apollo/client/react";
import { GET_CONTRIBUTION } from "@/lib/graphql/queries";
import { GET_CONTRIBUTIONS_BY_CHECKOUT_ID, CHECK_PAYMENT_STATUS } from "@/lib/graphql/payment-status-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Clock, XCircle, ArrowLeft, RefreshCw, ReceiptText } from "lucide-react";
import { LoginButton } from "@/components/auth/login-button";
import { useAuth } from "@/lib/auth/auth-context";
import { MemberLayout } from "@/components/layouts/member-layout";
import { StatusBadge, statusToVariant } from "@/components/ui/status-badge";

interface Contribution {
  id: string;
  amount: string;
  status: string;
  transactionDate: string | null;
  purposeName: string | null;
  // Redacted to "" for a viewer who is not the giver (nor staff / a scoped admin).
  departmentMemberIdentifier?: string | null;
  contributionGroupId: string | null;
  /** System receipt number (YYYYMMDD-NNNN); never redacted, null until issued. */
  receiptNumber?: string | null;
  member: {
    id: string;
    /** First name only for a viewer who is not the giver. */
    fullName: string;
    /** null for a viewer who is not the giver. */
    phoneNumber?: string | null;
    /** null for a viewer who is not the giver (not requested in every mode). */
    memberNumber?: string | null;
  };
  category: {
    id: string;
    name: string;
  };
  mpesaTransaction: {
    id: string;
    /** null for a viewer who is not the giver. */
    mpesaReceiptNumber?: string | null;
    resultDesc?: string | null;
  } | null;
}

interface GetContributionData {
  contribution: Contribution | null;
}

interface GetContributionsByCheckoutData {
  contributionsByCheckoutId: Contribution[];
}

/**
 * True when a redactable string actually carries a value.
 *
 * The backend blanks giver details for anyone who is not the giver (or staff /
 * a scoped department admin): some fields come back as `null`, others as `""`.
 * Every detail row that can be redacted is guarded with this so the page never
 * renders an empty label/value pair.
 */
function hasText(value?: string | null): value is string {
  return typeof value === "string" && value.trim() !== "";
}

function StatusIcon({ status }: { status: string }) {
  const cfg = getStatusConfig(status, null);
  const Icon = cfg.icon;
  return <Icon className={`h-8 w-8 ${cfg.color}`} />;
}

function getStatusConfig(status: string, resultDesc: string | null | undefined) {
  switch (status) {
    case "completed":
      return {
        icon: CheckCircle2,
        color: "text-success",
        bgColor: "bg-success/12",
        borderColor: "border-success/30",
        title: "Payment Successful!",
        description: "Your contribution has been received and processed.",
      };
    case "failed":
      return {
        icon: XCircle,
        color: "text-destructive",
        bgColor: "bg-destructive/12",
        borderColor: "border-destructive/30",
        title: "Payment Failed",
        description: resultDesc || "The payment could not be processed.",
      };
    default: // pending
      return {
        icon: Clock,
        color: "text-warning",
        bgColor: "bg-warning/12",
        borderColor: "border-warning/30",
        title: "Payment Pending",
        description: "Waiting for M-Pesa confirmation. Please check your phone.",
      };
  }
}

// ─── Single-contribution mode ──────────────────────────────────────────────
function SingleContributionConfirmation({
  contributionId,
  checkoutRequestId,
}: {
  contributionId: string;
  checkoutRequestId: string;
}) {
  const router = useRouter();
  const [isPolling, setIsPolling] = useState(true);

  const { data, loading, error, refetch } = useQuery<GetContributionData>(GET_CONTRIBUTION, {
    variables: { id: contributionId },
    pollInterval: isPolling ? 5000 : 0,
    fetchPolicy: "network-only",
  });

  const contribution = data?.contribution;

  useEffect(() => {
    if (!contribution) return;
    const timeout = setTimeout(() => setIsPolling(false), 120000);
    if (contribution.status !== "pending") setIsPolling(false);
    return () => clearTimeout(timeout);
  }, [contribution]);

  if (loading) return <LoadingCard />;
  if (error || !contribution) return <ErrorCard message={error?.message} onRetry={refetch} onBack={() => router.push("/contribute")} />;

  const statusConfig = getStatusConfig(contribution.status, contribution.mpesaTransaction?.resultDesc);
  const StatusIconEl = statusConfig.icon;
  // Withheld (null) unless the viewer is the giver, staff or a scoped admin.
  const mpesaReceiptNumber = contribution.mpesaTransaction?.mpesaReceiptNumber;

  return (
    <ConfirmationLayout>
      <StatusCard config={statusConfig} isPolling={isPolling} status={contribution.status}>
        <StatusIconEl className={`h-8 w-8 ${statusConfig.color}`} />
      </StatusCard>

      <DetailsCard>
        <ReceiptNumberPanel receiptNumbers={[contribution.receiptNumber]} />
        <DetailRow label="Amount" value={`KES ${Number.parseFloat(contribution.amount).toLocaleString()}`} />
        <DetailRow label="Department" value={contribution.category.name} />
        {hasText(contribution.departmentMemberIdentifier) && (
          <DetailRow
            label={`${contribution.category.name} member #`}
            value={<span className="font-mono">{contribution.departmentMemberIdentifier}</span>}
          />
        )}
        <DetailRow
          label="Status"
          value={
            <StatusBadge variant={statusToVariant(contribution.status)} className="capitalize">
              {contribution.status}
            </StatusBadge>
          }
        />
        <DetailRow
          label="Date"
          value={contribution.transactionDate ? new Date(contribution.transactionDate).toLocaleDateString() : "Pending"}
        />
        <GiverRow member={contribution.member} />
        {hasText(mpesaReceiptNumber) && (
          <DetailRow label="M-Pesa Receipt" value={<span className="font-mono">{mpesaReceiptNumber}</span>} wide />
        )}
      </DetailsCard>

      {contribution.status === "pending" && <PendingStepsCard />}

      <ActionButtons
        isPending={contribution.status === "pending"}
        isCompleted={contribution.status === "completed"}
        onRefetch={refetch}
        checkoutRequestId={checkoutRequestId}
        receiptNumber={contribution.receiptNumber}
      />
    </ConfirmationLayout>
  );
}

// ─── Multi-contribution mode ───────────────────────────────────────────────
function MultiContributionConfirmation({ checkoutRequestId }: { checkoutRequestId: string }) {
  const router = useRouter();
  const [isPolling, setIsPolling] = useState(true);

  const { data, loading, error, refetch } = useQuery<GetContributionsByCheckoutData>(
    GET_CONTRIBUTIONS_BY_CHECKOUT_ID,
    {
      variables: { checkoutRequestId },
      pollInterval: isPolling ? 5000 : 0,
      fetchPolicy: "network-only",
    }
  );

  const contributions = data?.contributionsByCheckoutId ?? [];
  // Derive overall status: completed only if ALL are completed; failed if any failed
  const overallStatus = (() => {
    if (contributions.length === 0) return "pending";
    if (contributions.every((c) => c.status === "completed")) return "completed";
    if (contributions.some((c) => c.status === "failed")) return "failed";
    return "pending";
  })();

  const firstContrib = contributions[0];

  useEffect(() => {
    const timeout = setTimeout(() => setIsPolling(false), 120000);
    if (overallStatus !== "pending") setIsPolling(false);
    return () => clearTimeout(timeout);
  }, [overallStatus]);

  if (loading) return <LoadingCard />;
  if (error) return <ErrorCard message={error.message} onRetry={refetch} onBack={() => router.push("/contribute")} />;

  const statusConfig = getStatusConfig(
    overallStatus,
    firstContrib?.mpesaTransaction?.resultDesc
  );
  const StatusIconEl = statusConfig.icon;

  const totalAmount = contributions.reduce((sum, c) => sum + parseFloat(c.amount), 0);
  const mpesaReceiptNumber = firstContrib?.mpesaTransaction?.mpesaReceiptNumber;

  return (
    <ConfirmationLayout>
      <StatusCard config={statusConfig} isPolling={isPolling} status={overallStatus}>
        <StatusIconEl className={`h-8 w-8 ${statusConfig.color}`} />
      </StatusCard>

      <DetailsCard>
        {/* A split / multi-category payment may be receipted once or per line. */}
        <ReceiptNumberPanel receiptNumbers={contributions.map((c) => c.receiptNumber)} />
        <DetailRow label="Total Amount" value={`KES ${totalAmount.toLocaleString()}`} />
        <DetailRow
          label="Status"
          value={
            <StatusBadge variant={statusToVariant(overallStatus)} className="capitalize">
              {overallStatus}
            </StatusBadge>
          }
        />
        {firstContrib && <GiverRow member={firstContrib.member} />}
        {hasText(mpesaReceiptNumber) && (
          <DetailRow label="M-Pesa Receipt" value={<span className="font-mono">{mpesaReceiptNumber}</span>} wide />
        )}

        {/* Per-category / per-purpose breakdown */}
        {contributions.length > 0 && (() => {
          const categoryIds = new Set(contributions.map((c) => c.category.id));
          const isAutoSplit = categoryIds.size === 1 && contributions.length > 1;
          const headingLabel = isAutoSplit ? "Auto-split breakdown" : "Breakdown";
          return (
            <div className="col-span-2 pt-2">
              <p className="text-sm text-muted-foreground mb-2">{headingLabel}</p>
              <div className="space-y-1">
                {contributions.map((c) => (
                  <div key={c.id} className="flex justify-between text-sm">
                    <span>
                      {isAutoSplit ? (c.purposeName || c.category.name) : c.category.name}
                      {hasText(c.departmentMemberIdentifier) && (
                        <span className="ml-1 text-xs text-muted-foreground">
                          (#{c.departmentMemberIdentifier})
                        </span>
                      )}
                    </span>
                    <span className="font-medium">KES {Number.parseFloat(c.amount).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </DetailsCard>

      {overallStatus === "pending" && <PendingStepsCard />}

      <ActionButtons
        isPending={overallStatus === "pending"}
        isCompleted={overallStatus === "completed"}
        onRefetch={refetch}
        checkoutRequestId={checkoutRequestId}
        receiptNumber={contributions.map((c) => c.receiptNumber).find(hasText)}
      />
    </ConfirmationLayout>
  );
}

// ─── Shared UI building blocks ─────────────────────────────────────────────
function LoadingCard() {
  return (
    <div className="min-h-screen bg-muted flex items-center justify-center px-4">
      <Card className="max-w-md w-full">
        <CardContent className="pt-6 text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
          <p className="text-muted-foreground">Loading contribution details...</p>
        </CardContent>
      </Card>
    </div>
  );
}

function ErrorCard({
  message,
  onRetry,
  onBack,
}: {
  message?: string;
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <div className="min-h-screen bg-muted flex items-center justify-center px-4">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="text-destructive">Error</CardTitle>
          <CardDescription>{message || "Could not load contribution details"}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={onRetry} variant="outline" className="w-full">
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
          <Button onClick={onBack} className="w-full">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Contribute
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function ConfirmationLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <div className="min-h-screen bg-muted py-12 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <Button variant="ghost" onClick={() => router.push("/contribute")} className="mb-4">
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Contribute
        </Button>
        {children}
        {/* fundraising-hook: "Share this campaign" after a campaign gift (S2-UI-C) */}
        <ConfirmationCampaignShare />
      </div>
    </div>
  );
}

function StatusCard({
  config,
  isPolling,
  status,
  children,
}: {
  config: ReturnType<typeof getStatusConfig>;
  isPolling: boolean;
  status: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={`${config.borderColor} ${config.bgColor}`}>
      <CardHeader>
        <div className="flex items-center gap-3">
          {children}
          <div>
            <CardTitle className={config.color}>{config.title}</CardTitle>
            <CardDescription className="mt-1">{config.description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      {status === "pending" && isPolling && (
        <CardContent>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span>Auto-refreshing status...</span>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

function DetailsCard({ children }: { children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Contribution Details</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
      </CardContent>
    </Card>
  );
}

function DetailRow({
  label,
  value,
  subValue,
  wide,
}: {
  label: string;
  value: React.ReactNode;
  subValue?: string | null;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-lg font-semibold">{value}</p>
      {hasText(subValue) && <p className="text-sm text-muted-foreground">{subValue}</p>}
    </div>
  );
}

/**
 * The system receipt number — the giver's proof of the gift.
 *
 * Unlike the M-Pesa code and the giver's phone, this is shown to every viewer,
 * so it is the one identifier a shared confirmation link can be checked
 * against. Renders nothing until a receipt has been issued.
 */
function ReceiptNumberPanel({ receiptNumbers }: { receiptNumbers: (string | null | undefined)[] }) {
  const numbers = Array.from(new Set(receiptNumbers.filter(hasText)));
  if (numbers.length === 0) return null;
  return (
    <div className="col-span-2 rounded-lg border border-primary/30 bg-primary/5 p-4">
      <p className="text-sm text-muted-foreground">
        {numbers.length > 1 ? "Receipt Nos." : "Receipt No."}
      </p>
      <p className="mt-0.5 font-mono text-2xl font-bold tracking-wide text-primary break-all">
        {numbers.join(" · ")}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Keep this number — it is your proof of this gift.
      </p>
    </div>
  );
}

/**
 * The giver, as much of them as this viewer may see.
 *
 * For the giver (or staff) that is the full name plus phone; for anyone else
 * the backend sends the first name alone, so the row shows just that — no
 * empty phone line implying details are missing.
 */
function GiverRow({
  member,
}: {
  member: { fullName: string; phoneNumber?: string | null };
}) {
  if (!hasText(member.fullName)) return null;
  return <DetailRow label="Giver" value={member.fullName} subValue={member.phoneNumber} wide />;
}

function PendingStepsCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Next Steps</CardTitle>
      </CardHeader>
      <CardContent>
        <ol className="list-decimal list-inside space-y-2 text-sm">
          <li>Check your phone for the M-Pesa prompt</li>
          <li>Enter your M-Pesa PIN to complete the payment</li>
          <li>You&apos;ll receive a confirmation SMS from M-Pesa</li>
          <li>This page will update automatically when payment is confirmed</li>
        </ol>
      </CardContent>
    </Card>
  );
}

function ActionButtons({
  isPending,
  isCompleted,
  onRefetch,
  checkoutRequestId,
  receiptNumber,
}: {
  isPending: boolean;
  isCompleted: boolean;
  onRefetch: () => void;
  checkoutRequestId?: string;
  /** S7: once issued, "View receipt" is the main action. */
  receiptNumber?: string | null;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const { isAuthenticated } = useAuth();

  const [checkPaymentStatus] = useMutation(CHECK_PAYMENT_STATUS);

  const handleCheckStatus = async () => {
    if (!checkoutRequestId) {
      onRefetch();
      return;
    }
    setChecking(true);
    try {
      await checkPaymentStatus({ variables: { checkoutRequestId } });
      // Refetch the query data to pick up any status changes
      await onRefetch();
    } catch {
      // Fallback to plain refetch if mutation fails
      await onRefetch();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {isCompleted && receiptNumber && (
        <Button className="w-full" size="lg" onClick={() => router.push(`/receipts/${encodeURIComponent(receiptNumber)}`)}>
          <ReceiptText className="h-4 w-4 mr-2" />
          View receipt
        </Button>
      )}
      <div className="flex flex-col sm:flex-row gap-3">
        {isPending && (
          <Button onClick={handleCheckStatus} variant="outline" className="flex-1" disabled={checking}>
            <RefreshCw className={`h-4 w-4 mr-2 ${checking ? "animate-spin" : ""}`} />
            {checking ? "Checking M-Pesa..." : "Check Status"}
          </Button>
        )}
        <Button
          onClick={() => router.push("/contribute")}
          className="flex-1"
          variant={isCompleted && receiptNumber ? "outline" : "default"}
        >
          Make Another Contribution
        </Button>
      </div>
      {isCompleted && (
        isAuthenticated ? (
          <Button variant="secondary" className="w-full" onClick={() => router.push("/dashboard")}>
            Go to Dashboard
          </Button>
        ) : (
          <LoginButton variant="secondary" className="w-full">
            Login to View Dashboard
          </LoginButton>
        )
      )}
    </div>
  );
}

// ─── Root component ────────────────────────────────────────────────────────
function ConfirmationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated } = useAuth();
  const contributionId = searchParams.get("id");
  const checkoutRequestId = searchParams.get("checkoutRequestId");

  // Route to the appropriate mode
  let content: React.ReactNode;

  if (contributionId) {
    content = (
      <SingleContributionConfirmation
        contributionId={contributionId}
        checkoutRequestId={checkoutRequestId ?? ""}
      />
    );
  } else if (checkoutRequestId) {
    content = <MultiContributionConfirmation checkoutRequestId={checkoutRequestId} />;
  } else {
    content = (
    <div className="min-h-screen bg-muted flex items-center justify-center px-4">
      <Card className="max-w-md w-full">
        <CardHeader>
          <CardTitle className="text-destructive">Invalid Request</CardTitle>
          <CardDescription>No contribution information found.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => router.push("/contribute")} className="w-full">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Contribute
          </Button>
        </CardContent>
      </Card>
    </div>
    );
  }

  return isAuthenticated ? <MemberLayout>{content}</MemberLayout> : content;
}

export default function ConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-muted flex items-center justify-center px-4">
          <Card className="max-w-md w-full">
            <CardContent className="pt-6 text-center">
              <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
              <p className="text-muted-foreground">Loading...</p>
            </CardContent>
          </Card>
        </div>
      }
    >
      <ConfirmationContent />
    </Suspense>
  );
}
