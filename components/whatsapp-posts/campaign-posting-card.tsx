/**
 * A campaign's WhatsApp posting switches and what each post will do
 * (ADR-0023; WHATSAPP_POSTS_FIX §7).
 *
 * The status under each switch comes from the server's one rule
 * (`campaignPostingState`), so the screen says exactly what the senders will
 * do: "On — next post …" or the reason it will not post. A switch whose church
 * switch is off cannot be turned on here. Each flip sends one switch; the
 * answer carries the campaign, so every cached copy of it refreshes.
 */

"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client/react";
import { AlertCircle, PauseCircle } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  GET_CAMPAIGN_POSTING_STATE,
  SET_CAMPAIGN_POSTING_SWITCH,
  type CampaignPostingState,
  type CampaignPostingStateData,
  type CampaignPostingSwitch,
  type PostingDecision,
  type SetCampaignPostingSwitchData,
  type SetCampaignPostingSwitchVars,
} from "@/lib/graphql/whatsapp-posting";
import { useUserRole } from "@/lib/hooks/use-user-role";

import { POSTING_HELP } from "./church-posting-card";

type DecisionKey = "totals" | "giftTrigger" | "list" | "tagging";

interface Row {
  key: DecisionKey;
  switch: CampaignPostingSwitch;
  label: string;
  /** What "on" means for this post, when it has no next time. */
  onText: string;
}

const ROWS: Row[] = [
  { key: "totals", switch: "TOTALS", label: "Daily totals", onText: "On" },
  {
    key: "giftTrigger",
    switch: "GIFT_TRIGGER",
    label: "Post the totals when a gift arrives",
    onText: "On — posts the totals shortly after each gift",
  },
  { key: "list", switch: "LIST", label: "Long list", onText: "On" },
  { key: "tagging", switch: "TAGGING", label: "Tag givers in the shout-out", onText: "On — each new giver is tagged once" },
];

export function formatNextPost(iso: string): string {
  return new Date(iso).toLocaleString("en-KE", {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false,
    timeZone: "Africa/Nairobi",
  });
}

export function statusText(row: Row, decision: PostingDecision): string {
  if (!decision.on) return decision.reason;
  if (decision.nextPostAt && (row.key === "totals" || row.key === "list")) {
    return `On — next post ${formatNextPost(decision.nextPostAt)}`;
  }
  return row.onText;
}

export function CampaignPostingCard({ campaignId }: { campaignId: string }) {
  const { data, loading, error } = useQuery<CampaignPostingStateData>(GET_CAMPAIGN_POSTING_STATE, {
    variables: { campaignId },
    skip: !campaignId,
    fetchPolicy: "cache-and-network",
  });
  const [setSwitch] = useMutation<SetCampaignPostingSwitchData, SetCampaignPostingSwitchVars>(SET_CAMPAIGN_POSTING_SWITCH);
  const [saving, setSaving] = useState<CampaignPostingSwitch | null>(null);
  const { isAdmin } = useUserRole();

  if (loading && !data) return <Skeleton className="h-64 w-full" />;
  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertDescription>Could not load this campaign&apos;s WhatsApp posting: {error.message}</AlertDescription>
      </Alert>
    );
  }
  const state = data?.campaignPostingState;
  if (!state) return null;

  const flip = async (row: Row, on: boolean) => {
    setSaving(row.switch);
    try {
      const answer = (await setSwitch({
        variables: { campaignId, switch: row.switch, on },
        update: (cache, { data: result }) => {
          const next: CampaignPostingState | null | undefined = result?.setCampaignPostingSwitch.state;
          if (next) {
            cache.writeQuery<CampaignPostingStateData>({
              query: GET_CAMPAIGN_POSTING_STATE,
              variables: { campaignId },
              data: { campaignPostingState: next },
            });
          }
        },
      })).data?.setCampaignPostingSwitch;
      if (!answer?.success) toast.error(answer?.message ?? "Could not save.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card data-testid="campaign-posting">
      <CardHeader>
        <CardTitle>Posting</CardTitle>
        <CardDescription>What this campaign posts to its WhatsApp group. {POSTING_HELP}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {state.paused && (
          <Alert data-testid="posting-paused">
            <PauseCircle />
            <AlertDescription>
              WhatsApp posts are paused for the whole church. Nothing is posted until an admin switches them back on.
            </AlertDescription>
          </Alert>
        )}
        <div className="divide-y rounded-lg border">
          {ROWS.map((row) => {
            const decision = state[row.key];
            const churchOff = !decision.churchOn;
            return (
              <div key={row.key} className="flex items-center justify-between gap-4 px-3 py-2"
                data-testid={`posting-${row.key}`}>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{row.label}</p>
                  <p className={`text-sm ${decision.on ? "text-muted-foreground" : "text-amber-700 dark:text-amber-400"}`}
                    data-testid={`posting-${row.key}-status`}>
                    {statusText(row, decision)}
                  </p>
                </div>
                <Switch
                  aria-label={row.label}
                  checked={decision.campaignOn}
                  disabled={saving !== null || (churchOff && !decision.campaignOn)}
                  title={churchOff ? decision.reason : undefined}
                  onCheckedChange={(on) => void flip(row, on)}
                />
              </div>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">
          {isAdmin ? (
            <>
              The church switches, the wait after a gift and the most people tagged in one post are on{" "}
              <Link className="underline" href="/admin/whatsapp-posts">WhatsApp posts</Link>.
            </>
          ) : (
            "A church admin sets the church switches, the wait after a gift and the most people tagged in one post."
          )}
        </p>
      </CardContent>
    </Card>
  );
}
