/**
 * The church's WhatsApp posting switches (ADR-0023; WHATSAPP_POSTS_FIX §7).
 *
 * Each switch saves the moment it is flipped and sends only its own field, so
 * one switch never changes another. While it saves it is disabled; a refusal
 * puts it back and says why. The two numbers save when the box loses focus or
 * on Enter. Nothing here is set in the server's environment any more.
 */

"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { AlertCircle, PauseCircle } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  GET_WHATSAPP_POSTING_SETTINGS,
  UPDATE_WHATSAPP_POSTING_SETTINGS,
  type ChurchSwitch,
  type UpdateWhatsappPostingSettingsData,
  type UpdateWhatsappPostingSettingsVars,
  type WhatsAppPostingSettings,
  type WhatsAppPostingSettingsInput,
  type WhatsappPostingSettingsData,
} from "@/lib/graphql/whatsapp-posting";

export const POSTING_HELP =
  "The totals list shows names. Only the shout-out tags, once per gift. The long list never tags.";

const WAIT_MIN = 30;
const WAIT_MAX = 900;

interface SwitchRow {
  field: ChurchSwitch;
  label: string;
  hint: string;
}

const SWITCHES: SwitchRow[] = [
  {
    field: "totalsEnabled",
    label: "Daily totals",
    hint: "Today's total and who gave, on each campaign's schedule (by default every evening at 21:00).",
  },
  {
    field: "giftTriggerEnabled",
    label: "Post the totals when a gift arrives",
    hint: "After a gift, wait a little for more, then post the totals with a shout-out to the new givers.",
  },
  {
    field: "listEnabled",
    label: "Long list",
    hint: "Every giver and amount, in the evening after the totals (by default at 21:05). Never tags anyone.",
  },
  {
    field: "taggingEnabled",
    label: "Tag givers in the shout-out",
    hint: "Off: the shout-out names givers without tagging them.",
  },
];

function NumberSetting({
  id, label, help, value, min, max, onSave, disabled,
}: {
  id: string;
  label: string;
  help: string;
  value: number;
  min: number;
  max: number;
  onSave: (next: number) => Promise<boolean>;
  disabled: boolean;
}) {
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? String(value);

  const commit = async () => {
    if (text === null || text === String(value)) {
      setText(null);
      return;
    }
    const next = Number(text);
    if (text.trim() === "" || !Number.isInteger(next) || next < min || next > max) {
      toast.error(`${label}: a whole number from ${min} to ${max}.`);
      setText(null);
      return;
    }
    await onSave(next);
    setText(null);
  };

  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={1}
        className="w-32"
        value={shown}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        aria-describedby={`${id}-help`}
      />
      <p id={`${id}-help`} className="text-sm text-muted-foreground">{help}</p>
    </div>
  );
}

export function ChurchPostingCard() {
  const { data, loading, error } = useQuery<WhatsappPostingSettingsData>(GET_WHATSAPP_POSTING_SETTINGS);
  const [update] = useMutation<UpdateWhatsappPostingSettingsData, UpdateWhatsappPostingSettingsVars>(
    UPDATE_WHATSAPP_POSTING_SETTINGS,
  );
  const [saved, setSaved] = useState<WhatsAppPostingSettings | null>(null);
  const [saving, setSaving] = useState<keyof WhatsAppPostingSettingsInput | null>(null);

  const settings = saved ?? data?.whatsappPostingSettings ?? null;

  if (loading && !data) return <Skeleton className="h-72 w-full" />;
  if (error && !data) {
    return (
      <Alert variant="destructive">
        <AlertCircle />
        <AlertDescription>Could not load the WhatsApp posting switches: {error.message}</AlertDescription>
      </Alert>
    );
  }
  if (!settings) return null;

  const change = async (input: WhatsAppPostingSettingsInput): Promise<boolean> => {
    const field = Object.keys(input)[0] as keyof WhatsAppPostingSettingsInput;
    setSaving(field);
    try {
      const answer = (await update({ variables: { input } })).data?.updateWhatsappPostingSettings;
      if (answer?.success && answer.settings) {
        setSaved(answer.settings);
        return true;
      }
      toast.error(answer?.message ?? "Could not save.");
      return false;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save.");
      return false;
    } finally {
      setSaving(null);
    }
  };

  const busy = saving !== null;

  return (
    <Card data-testid="church-posting">
      <CardHeader>
        <CardTitle>Posting</CardTitle>
        <CardDescription>
          What goes to the campaigns&apos; WhatsApp groups, for the whole church. Each campaign can switch its own
          posts off on its WhatsApp posts tab. {POSTING_HELP}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-center justify-between gap-4 rounded-lg border border-destructive/40 px-3 py-2">
          <span className="space-y-0.5">
            <span className="flex items-center gap-2 text-sm font-medium">
              <PauseCircle className="size-4" />Pause all WhatsApp posts
            </span>
            <span className="block text-sm text-muted-foreground">
              Stops every group post, announcements and &ldquo;Send now&rdquo; included, until you switch it back.
            </span>
          </span>
          <Switch
            aria-label="Pause all WhatsApp posts"
            checked={settings.postingPaused}
            disabled={busy}
            onCheckedChange={(on) => void change({ postingPaused: on })}
          />
        </label>
        {settings.postingPaused && (
          <Alert data-testid="posting-paused">
            <AlertCircle />
            <AlertDescription>WhatsApp posts are paused for the whole church. Nothing is posted.</AlertDescription>
          </Alert>
        )}
        <div className="divide-y rounded-lg border">
          {SWITCHES.map(({ field, label, hint }) => {
            const needsTotals = field === "giftTriggerEnabled" && !settings.totalsEnabled;
            return (
              <label key={field} className="flex items-center justify-between gap-4 px-3 py-2">
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-sm text-muted-foreground">
                    {needsTotals ? "Needs daily totals on: the post after a gift is the totals post." : hint}
                  </span>
                </span>
                <Switch
                  aria-label={label}
                  checked={settings[field]}
                  disabled={busy}
                  onCheckedChange={(on) => void change({ [field]: on })}
                />
              </label>
            );
          })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <NumberSetting
            id="gift-wait-seconds"
            label="Wait after a gift (seconds)"
            help={`Gifts in this time share one post. From ${WAIT_MIN} to ${WAIT_MAX}.`}
            value={settings.giftWaitSeconds}
            min={WAIT_MIN}
            max={WAIT_MAX}
            disabled={busy}
            onSave={(giftWaitSeconds) => change({ giftWaitSeconds })}
          />
          <NumberSetting
            id="max-mentions"
            label="Most people tagged in one post"
            help={`From 0 (tag nobody) to ${settings.maxMentionsCeiling}. Givers past this are named without a tag.`}
            value={settings.maxMentionsPerPost}
            min={0}
            max={settings.maxMentionsCeiling}
            disabled={busy}
            onSave={(maxMentionsPerPost) => change({ maxMentionsPerPost })}
          />
        </div>
      </CardContent>
    </Card>
  );
}
