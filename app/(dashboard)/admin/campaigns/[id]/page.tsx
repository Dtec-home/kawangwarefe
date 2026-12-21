/**
 * /admin/campaigns/[id] — one campaign, as tabs (Fundraising S0 shell).
 *
 * Owned by the Integrator. Every tab is a component owned by one lane, so
 * lanes never edit this file:
 *   Overview   — S1-UI-A  components/campaigns/admin/campaign-overview.tsx
 *   Updates    — S2-UI-D  components/campaigns/admin/updates/updates-tab.tsx
 *   Share list — S2-UI-D  components/campaigns/admin/whatsapp-share/whatsapp-share-tab.tsx
 *   Pledges    — S3-UI-F  components/pledges/admin/campaign-pledges-tab.tsx
 *   Statement  — S4-UI-G  components/campaigns/admin/statement/statement-tab.tsx
 *   Close out  — S4-UI-H  components/campaigns/admin/closeout/closeout-tab.tsx
 *   Champions  — S5-UI-J  components/campaigns/admin/champions/champions-tab.tsx
 */

"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@apollo/client/react";
import { ArrowLeft } from "lucide-react";

import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { CAMPAIGN_TABS, CAMPAIGN_TAB_GROUPS } from "@/components/campaigns/admin/campaign-tabs";
import { CampaignStatusBadge } from "@/components/campaigns/admin/list/campaign-status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GET_CAMPAIGN, type CampaignData, type CampaignVars } from "@/lib/graphql/fundraising/campaigns";
import { useUiLook } from "@/lib/ui-look/ui-look-provider";

/** New look (S6): the campaign's name, status and code above its tabs, with the way back. */
function CampaignHeader({ campaignId }: { campaignId: string }) {
  const { data } = useQuery<CampaignData, CampaignVars>(GET_CAMPAIGN, {
    variables: { id: campaignId },
    skip: !campaignId,
  });
  const campaign = data?.campaign;
  return (
    <div className="space-y-2">
      <Link
        href="/admin/campaigns"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="h-4 w-4" />
        All campaigns
      </Link>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{campaign?.title ?? "Campaign"}</h1>
        {campaign && <CampaignStatusBadge status={campaign.status} />}
      </div>
      {campaign && (
        <p className="text-sm text-muted-foreground">
          <span className="font-mono">{campaign.paybillCode}</span> · {campaign.categoryName}
          {campaign.purposeName ? ` · ${campaign.purposeName}` : ""}
        </p>
      )}
    </div>
  );
}

function CampaignPageContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const campaignId = String(params?.id ?? "");
  const requested = searchParams?.get("tab");
  const tab = CAMPAIGN_TABS.some((t) => t.value === requested) ? String(requested) : "overview";
  const isNew = useUiLook().look === "new";
  const labelOf = (value: string) => CAMPAIGN_TABS.find((t) => t.value === value)?.label ?? value;

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => router.replace(`/admin/campaigns/${campaignId}?tab=${value}`)}
      className="space-y-4"
    >
      {isNew && <CampaignHeader campaignId={campaignId} />}
      {isNew ? (
        // S6: the eight tabs in three groups, so the right one is quicker to find.
        <TabsList className="h-auto flex-wrap justify-start gap-y-1">
          {CAMPAIGN_TAB_GROUPS.map((group, index) => (
            <div key={group.label} className="flex items-center gap-0.5">
              {index > 0 && <span aria-hidden className="mx-1 h-5 w-px bg-border" />}
              <span aria-hidden className="px-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {group.label}
              </span>
              {group.tabs.map((value) => (
                <TabsTrigger key={value} value={value}>
                  {labelOf(value)}
                </TabsTrigger>
              ))}
            </div>
          ))}
        </TabsList>
      ) : (
        <TabsList className="flex-wrap h-auto">
          {CAMPAIGN_TABS.map(({ value, label }) => (
            <TabsTrigger key={value} value={value}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      )}
      {CAMPAIGN_TABS.map(({ value, Component }) => (
        <TabsContent key={value} value={value}>
          <Component campaignId={campaignId} />
        </TabsContent>
      ))}
    </Tabs>
  );
}

export default function AdminCampaignPage() {
  return (
    <AdminProtectedRoute requiredAccess="category-admin">
      <AdminLayout>
        <Suspense fallback={null}>
          <CampaignPageContent />
        </Suspense>
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
