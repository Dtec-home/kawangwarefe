/**
 * The church-wide totals-post settings (WA-3, US-22/US-23, E3/E8) and the
 * church WhatsApp group used for announcements (E4). Admins only; every
 * campaign follows these unless its own "WhatsApp posts" tab overrides them.
 */

"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { AlertCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { GET_CAMPAIGNS, type CampaignsData, type CampaignsVars } from "@/lib/graphql/fundraising/campaigns";
import {
  GET_WHATSAPP_POST_SETTINGS,
  UPDATE_WHATSAPP_POST_SETTINGS,
  type UpdateWhatsappPostSettingsData,
  type UpdateWhatsappPostSettingsVars,
  type WhatsappPostSettingsData,
} from "@/lib/graphql/whatsapp-posts";
import { toChurchInput, toFullOverrideInput, toSettings } from "@/lib/whatsapp-posts/inputs";
import type { ChurchPostSettings, PostSettings } from "@/lib/whatsapp-posts/types";

import { WhatsAppGroupPicker } from "@/components/whatsapp/whatsapp-group-picker";

import { PostSettingsEditor, type ActionResult } from "./post-settings-editor";
import { SELECT_CLASS } from "./schedule-section";

interface Draft {
  settings: PostSettings;
  groupId: string;
  /** Typed text, so the box can be cleared while editing; checked on save. */
  maxMentions: string;
}

/** A WhatsApp group holds at most 1024 people (the server sends the real ceiling). */
const FULL_GROUP = 1024;

const fromServer = (s: ChurchPostSettings): Draft => ({
  settings: toSettings(s),
  groupId: s.churchWhatsappGroupId,
  maxMentions: String(s.maxMentionsPerPost ?? s.maxMentionsCeiling ?? FULL_GROUP),
});

export function ChurchPostSettingsScreen() {
  const { data, loading, error } = useQuery<WhatsappPostSettingsData>(GET_WHATSAPP_POST_SETTINGS);
  const { data: campaignsData } = useQuery<CampaignsData, CampaignsVars>(GET_CAMPAIGNS, {
    variables: { status: null, search: null },
  });
  const [update] = useMutation<UpdateWhatsappPostSettingsData, UpdateWhatsappPostSettingsVars>(UPDATE_WHATSAPP_POST_SETTINGS);
  const [saved, setSaved] = useState<Draft | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [previewWith, setPreviewWith] = useState<string | null>(null);

  // The server's answer seeds the screen once; later answers come from Save.
  const server = data?.whatsappPostSettings;
  const base = saved ?? (server ? fromServer(server) : null);
  const current = draft ?? base;

  const campaigns = useMemo(() => campaignsData?.campaigns ?? [], [campaignsData]);
  const defaultCampaign = campaigns.find((c) => c.status === "ACTIVE") ?? campaigns[0];
  const campaignId = previewWith ?? defaultCampaign?.id ?? null;

  if (loading && !data) return <Skeleton className="h-96 w-full" />;
  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertDescription>Could not load the WhatsApp post settings: {error.message}</AlertDescription>
      </Alert>
    );
  }
  if (!current || !base) return null;

  const dirty = JSON.stringify(current) !== JSON.stringify(base);

  const ceiling = server?.maxMentionsCeiling ?? FULL_GROUP;

  const save = async (): Promise<ActionResult> => {
    const most = Number(current.maxMentions);
    if (current.maxMentions.trim() === "" || !Number.isInteger(most) || most < 0 || most > ceiling) {
      return { success: false, message: `Tag between 0 and ${ceiling} people in one post.` };
    }
    const { data: result } = await update({
      variables: { input: toChurchInput(current.settings, current.groupId, most) },
    });
    const answer = result?.updateWhatsappPostSettings;
    if (!answer) return { success: false, message: "Could not save the settings" };
    if (answer.success && answer.settings) {
      setSaved(fromServer(answer.settings));
      setDraft(null);
    }
    return answer;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp posts"
        description="When the totals post goes to each campaign's WhatsApp group and what it says. Every campaign follows these unless it changes them on its own WhatsApp posts tab."
      />
      <PostSettingsEditor
        value={current.settings}
        onChange={(settings) => setDraft({ ...current, settings })}
        previewCampaignId={campaignId}
        previewInput={toFullOverrideInput(current.settings)}
        previewEmptyText="Create a campaign to see a preview."
        previewToolbar={
          campaigns.length ? (
            <div className="space-y-1">
              <Label htmlFor="preview-campaign">Preview with</Label>
              <select id="preview-campaign" className={SELECT_CLASS} value={campaignId ?? ""}
                onChange={(e) => setPreviewWith(e.target.value)}>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null
        }
        onSave={save}
        dirty={dirty}
      >
        <Card>
          <CardHeader>
            <CardTitle>Announcements</CardTitle>
            <CardDescription>Published announcements are posted once to the church group.</CardDescription>
          </CardHeader>
          <CardContent>
            <WhatsAppGroupPicker
              id="church-whatsapp-group"
              label="Church WhatsApp group"
              blankLabel="No group (announcements are not posted)"
              description="The groups the church WhatsApp number is in. Announcements are posted here."
              value={current.groupId}
              onChange={(groupId) => setDraft({ ...current, groupId })}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Tagging</CardTitle>
            <CardDescription>
              Givers are tagged (@name) in the gift leaderboard and the totals post. The long list never tags anyone.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label htmlFor="max-mentions">Most people tagged in one post</Label>
            <Input
              id="max-mentions"
              type="number"
              inputMode="numeric"
              min={0}
              max={ceiling}
              step={1}
              className="w-32"
              value={current.maxMentions}
              onChange={(e) => setDraft({ ...current, maxMentions: e.target.value })}
              aria-describedby="max-mentions-help"
            />
            <p id="max-mentions-help" className="text-sm text-muted-foreground">
              From 0 (tag nobody) to {ceiling}, the most people a WhatsApp group can hold. Givers past this number
              are named without a tag. Tagging many people in every post makes WhatsApp more likely to flag the number.
            </p>
          </CardContent>
        </Card>
      </PostSettingsEditor>
    </div>
  );
}
