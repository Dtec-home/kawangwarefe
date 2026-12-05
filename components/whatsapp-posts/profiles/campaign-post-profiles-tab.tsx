/**
 * A campaign's "WhatsApp posts" tab (S6, ADR-0020, US-6.2..US-6.4; ADR-0023).
 *
 * On top, the Posting card: the campaign's switches and what each post will
 * do. Then two cards, one per kind: which profile the campaign follows (a
 * church profile or one of its department's; "Church default" follows
 * whichever is the default), a preview of exactly what the next post says,
 * and "Send now". Whether a post goes out is switched only on the Posting
 * card; the badge here shows the server's answer. Below, the post history.
 * Profiles themselves are edited on /admin/whatsapp-profiles.
 */

"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@apollo/client/react";
import { AlertCircle, Eye, Loader2, Save, Send } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GET_CAMPAIGN, type CampaignData, type CampaignVars } from "@/lib/graphql/fundraising/campaigns";
import {
  GET_CAMPAIGN_POST_HISTORY,
  GET_CAMPAIGN_POST_PROFILES,
  GET_POST_PROFILES,
  PREVIEW_CAMPAIGN_POST,
  SEND_CAMPAIGN_POST_NOW,
  SET_CAMPAIGN_POST_PROFILES,
  type CampaignPostHistoryData,
  type CampaignPostProfilesData,
  type PostProfileKind,
  type PostProfilesData,
  type PreviewCampaignPostData,
  type SendCampaignPostNowData,
  type SetCampaignPostProfilesData,
} from "@/lib/graphql/post-profiles";
import { GET_CAMPAIGN_POSTING_STATE, type CampaignPostingStateData } from "@/lib/graphql/whatsapp-posting";
import { KIND_LABELS } from "@/lib/whatsapp-posts/profiles";

import { CampaignPostingCard } from "../campaign-posting-card";
import { SELECT_CLASS } from "../schedule-section";

const DEFAULT = "";

interface Choice {
  profileId: string;
}

function formatWhen(iso: string | null): string {
  if (!iso) return "No post scheduled in the next week";
  return new Date(iso).toLocaleString("en-KE", {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi",
  });
}

function KindCard({
  campaignId, kind, choice, saved, postingOn, effectiveId, effectiveName, options, onChange, onSaved,
}: {
  campaignId: string;
  kind: PostProfileKind;
  choice: Choice;
  saved: Choice;
  /** From `campaignPostingState`: will this post go out? Null while loading. */
  postingOn: boolean | null;
  effectiveId: string | null;
  effectiveName: string | null;
  options: { id: string; name: string }[];
  onChange: (next: Choice) => void;
  onSaved: () => Promise<unknown>;
}) {
  const [setProfiles, { loading: saving }] = useMutation<SetCampaignPostProfilesData>(SET_CAMPAIGN_POST_PROFILES);
  const [sendNow, { loading: sending }] = useMutation<SendCampaignPostNowData>(SEND_CAMPAIGN_POST_NOW);
  const [showPreview, setShowPreview] = useState(false);
  const dirty = choice.profileId !== saved.profileId;
  const previewId = choice.profileId || effectiveId;
  const { data: preview, loading: previewing, error: previewError } = useQuery<PreviewCampaignPostData>(
    PREVIEW_CAMPAIGN_POST,
    { variables: { campaignId, profileId: previewId }, skip: !showPreview || !previewId, fetchPolicy: "network-only" },
  );
  const label = KIND_LABELS[kind];
  const idField = kind === "totals" ? "totalsProfileId" : "listProfileId";

  const save = async () => {
    const result = (await setProfiles({
      variables: { campaignId, [idField]: choice.profileId || null },
    })).data?.setCampaignPostProfiles;
    if (result?.success) {
      toast.success(result.message);
      await onSaved();
    } else {
      toast.error(result?.message ?? "Could not save.");
    }
  };

  const send = async () => {
    if (!previewId) return;
    const result = (await sendNow({ variables: { campaignId, profileId: previewId } })).data?.sendCampaignPostNow;
    if (result?.success) {
      toast.success(result.message);
      await onSaved();
    } else {
      toast.error(result?.message ?? "Could not send.");
    }
  };

  return (
    <Card data-testid={`post-card-${kind}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {label}
          {postingOn !== null && (
            <Badge variant={postingOn ? "default" : "outline"}>{postingOn ? "On" : "Off"}</Badge>
          )}
        </CardTitle>
        <CardDescription>
          {kind === "totals" ? "Today's total and who gave, by name, on the profile's schedule; the shout-out thanks new givers."
            : "Every giver and amount, posted on the profile's schedule (in parts when long). Givers are named, never tagged."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor={`${kind}-profile`}>Profile</Label>
          <select id={`${kind}-profile`} className={SELECT_CLASS} value={choice.profileId}
            onChange={(e) => onChange({ ...choice, profileId: e.target.value })}>
            <option value={DEFAULT}>Church default{effectiveName && !saved.profileId ? ` (${effectiveName})` : ""}</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void save()} disabled={!dirty || saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}Save
          </Button>
          <Button variant="outline" onClick={() => setShowPreview((v) => !v)} disabled={!previewId}>
            <Eye className="size-4" />{showPreview ? "Hide preview" : "Preview"}
          </Button>
          <Button variant="outline" onClick={() => void send()} disabled={!previewId || sending || dirty}>
            {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}Send now
          </Button>
        </div>
        {showPreview && (
          <div className="space-y-2" aria-label={`${label} preview`} role="region">
            {previewing && <Skeleton className="h-32 w-full" />}
            {previewError && <Alert variant="destructive"><AlertDescription>{previewError.message}</AlertDescription></Alert>}
            {preview && (
              <>
                <p className="text-xs text-muted-foreground">
                  Next post: {formatWhen(preview.previewCampaignPost.nextSlotAt)} · Group {preview.previewCampaignPost.groupId || "not set"}
                  {preview.previewCampaignPost.parts.length > 1 && ` · ${preview.previewCampaignPost.parts.length} parts`}
                </p>
                {preview.previewCampaignPost.parts.map((part, i) => (
                  <pre key={i} data-testid="post-preview-part"
                    className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-sm">{part}</pre>
                ))}
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function CampaignPostProfilesTab({ campaignId }: { campaignId: string }) {
  const { data: campaignData } = useQuery<CampaignData, CampaignVars>(GET_CAMPAIGN, {
    variables: { id: campaignId }, skip: !campaignId,
  });
  const categoryId = campaignData?.campaign?.categoryId ?? null;
  const { data, loading, error, refetch } = useQuery<CampaignPostProfilesData>(GET_CAMPAIGN_POST_PROFILES, {
    variables: { campaignId }, skip: !campaignId,
  });
  const { data: profilesData } = useQuery<PostProfilesData>(GET_POST_PROFILES, {
    variables: { departmentId: categoryId }, skip: !categoryId,
  });
  const { data: history, refetch: refetchHistory } = useQuery<CampaignPostHistoryData>(GET_CAMPAIGN_POST_HISTORY, {
    variables: { campaignId, limit: 20 }, skip: !campaignId, fetchPolicy: "cache-and-network",
  });
  const { data: posting } = useQuery<CampaignPostingStateData>(GET_CAMPAIGN_POSTING_STATE, {
    variables: { campaignId }, skip: !campaignId, fetchPolicy: "cache-and-network",
  });
  const [drafts, setDrafts] = useState<Partial<Record<PostProfileKind, Choice>>>({});

  if (loading && !data) return <Skeleton className="h-96 w-full" />;
  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertDescription>Could not load the WhatsApp posts: {error.message}</AlertDescription>
      </Alert>
    );
  }
  const state = data?.campaignPostProfiles;
  if (!state) return null;

  const saved: Record<PostProfileKind, Choice> = {
    totals: { profileId: state.totalsProfileId ?? DEFAULT },
    list: { profileId: state.listProfileId ?? DEFAULT },
  };
  const postingState = posting?.campaignPostingState;
  const postingOn = (kind: PostProfileKind) => (postingState ? postingState[kind].on : null);
  const profiles = profilesData?.whatsappPostProfiles ?? [];
  // A refresh after a change; it may be cut short when the tab closes (Apollo rejects with AbortError).
  const refresh = async () => {
    setDrafts({});
    await Promise.all([refetch(), refetchHistory()]).catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      <CampaignPostingCard campaignId={campaignId} />
      {!state.campaignGroupId && (
        <Alert>
          <AlertCircle />
          <AlertDescription>
            This campaign has no WhatsApp group. Posts go out only when the profile names its own group.
          </AlertDescription>
        </Alert>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        {(["totals", "list"] as PostProfileKind[]).map((kind) => {
          const effective = kind === "totals" ? state.effectiveTotalsProfile : state.effectiveListProfile;
          return (
            <KindCard key={kind} campaignId={campaignId} kind={kind} saved={saved[kind]} postingOn={postingOn(kind)}
              choice={drafts[kind] ?? saved[kind]}
              effectiveId={effective?.id ?? null} effectiveName={effective?.name ?? null}
              options={profiles.filter((p) => p.kind === kind && !p.isChurchDefault).map((p) => ({ id: p.id, name: p.name }))}
              onChange={(next) => setDrafts((d) => ({ ...d, [kind]: next }))} onSaved={refresh} />
          );
        })}
      </div>
      <p className="text-sm text-muted-foreground">
        Change what a profile posts and when on <Link className="underline" href="/admin/whatsapp-profiles">WhatsApp post profiles</Link>.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Post history</CardTitle>
          <CardDescription>The last posts to the group for this campaign.</CardDescription>
        </CardHeader>
        <CardContent>
          {(history?.campaignPostHistory ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing posted yet.</p>
          ) : (
            <Table aria-label="Post history">
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead><TableHead>Post</TableHead><TableHead>Profile</TableHead>
                  <TableHead className="text-right">Givers</TableHead><TableHead className="text-right">Total (KES)</TableHead>
                  <TableHead className="text-right">Parts</TableHead><TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history!.campaignPostHistory.map((row, i) => (
                  <TableRow key={`${row.at}-${i}`} data-testid="post-history-row">
                    <TableCell>{formatWhen(row.at)}</TableCell>
                    <TableCell>{KIND_LABELS[row.kind]}</TableCell>
                    <TableCell>{row.profileName ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.contributorCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{Number(row.totalAmount).toLocaleString("en-KE")}</TableCell>
                    <TableCell className="text-right tabular-nums">{row.parts}</TableCell>
                    <TableCell title={row.error || undefined}>
                      <Badge variant={row.status === "sent" ? "default" : row.status === "failed" ? "destructive" : "outline"}>
                        {row.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
