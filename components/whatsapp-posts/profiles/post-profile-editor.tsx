/**
 * Create or change one WhatsApp post profile (S6, US-6.1).
 *
 * Name, what it posts (daily totals or the long list, fixed once created),
 * who owns it (the church, or one of the caller's departments), when it goes
 * (`ScheduleSection`), how it reads (`LayoutSection` for totals; order, amounts
 * and guests for the list) and where to (`WhatsAppGroupPicker`, blank = the
 * campaign's own group). The server checks everything again.
 */

"use client";

import { useState } from "react";
import { Loader2, Save } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { WhatsAppGroupPicker } from "@/components/whatsapp/whatsapp-group-picker";
import type { ListSort, PostProfileKind } from "@/lib/graphql/post-profiles";
import { KIND_LABELS, type ProfileDraft } from "@/lib/whatsapp-posts/profiles";
import type { PostSettings, SettingField } from "@/lib/whatsapp-posts/types";
import { hasErrors, validateSettings } from "@/lib/whatsapp-posts/validation";

import { LayoutSection } from "../layout-section";
import { SELECT_CLASS, ScheduleSection } from "../schedule-section";

export interface OwnerOption {
  id: string | null;
  label: string;
}

export interface PostProfileEditorProps {
  value: ProfileDraft;
  onChange: (next: ProfileDraft) => void;
  creating: boolean;
  owners: OwnerOption[];
  canSetDefault: boolean;
  onSave: () => Promise<{ success: boolean; message: string }>;
  onCancel: () => void;
}

const NAME_MAX = 80;

export function PostProfileEditor({
  value, onChange, creating, owners, canSetDefault, onSave, onCancel,
}: PostProfileEditorProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const settingErrors = validateSettings(value.settings);
  const nameError = !value.name.trim() ? "Give the profile a name." :
    value.name.trim().length > NAME_MAX ? `Keep the name under ${NAME_MAX} characters.` : undefined;
  const invalid = hasErrors(settingErrors) || Boolean(nameError);

  const patch = (changes: Partial<ProfileDraft>) => {
    setError(null);
    onChange({ ...value, ...changes });
  };
  const setSetting = <K extends SettingField>(field: K, next: PostSettings[K]) =>
    patch({ settings: { ...value.settings, [field]: next } });

  const save = async () => {
    if (invalid) {
      setError(nameError ?? "Fix the highlighted settings first.");
      return;
    }
    setSaving(true);
    try {
      const result = await onSave();
      if (!result.success) setError(result.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); void save(); }} aria-label="Post profile">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="profile-name">Name</Label>
          <Input id="profile-name" value={value.name} maxLength={NAME_MAX + 20}
            placeholder="e.g. Nightly list to the youth group"
            aria-invalid={nameError && value.name ? true : undefined}
            onChange={(e) => patch({ name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-kind">Posts</Label>
          <select id="profile-kind" className={SELECT_CLASS} value={value.kind} disabled={!creating}
            onChange={(e) => patch({ kind: e.target.value as PostProfileKind })}>
            {(Object.keys(KIND_LABELS) as PostProfileKind[]).map((k) => (
              <option key={k} value={k}>{KIND_LABELS[k]}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-owner">Belongs to</Label>
          <select id="profile-owner" className={SELECT_CLASS} value={value.departmentId ?? ""}
            disabled={!creating || owners.length < 2}
            onChange={(e) => patch({ departmentId: e.target.value || null, isChurchDefault: false })}>
            {owners.map((o) => <option key={o.id ?? "church"} value={o.id ?? ""}>{o.label}</option>)}
          </select>
        </div>
        <div className="sm:col-span-2">
          <WhatsAppGroupPicker id="profile-group" label="WhatsApp group" value={value.groupId}
            onChange={(groupId) => patch({ groupId })} allowBlank blankLabel="The campaign's own group"
            departmentId={value.departmentId}
            description="Leave it on the campaign's own group unless this profile should always post somewhere else." />
        </div>
      </div>

      <section className="space-y-3" aria-labelledby="profile-when">
        <h3 id="profile-when" className="text-sm font-semibold">When it posts</h3>
        <ScheduleSection value={value.settings} errors={settingErrors} set={setSetting} />
      </section>

      <section className="space-y-3" aria-labelledby="profile-how">
        <h3 id="profile-how" className="text-sm font-semibold">What it says</h3>
        {value.kind === "totals" ? (
          <LayoutSection value={value.settings} errors={settingErrors} set={setSetting} />
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-list-sort">Order</Label>
              <select id="profile-list-sort" className={SELECT_CLASS} value={value.listSort}
                onChange={(e) => patch({ listSort: e.target.value as ListSort })}>
                <option value="amount_desc">Largest gift first</option>
                <option value="name">By name</option>
              </select>
            </div>
            <label className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2">
              <span className="text-sm">Show each giver&apos;s amount</span>
              <Switch aria-label="Show each giver's amount" checked={value.listShowAmounts}
                onCheckedChange={(on) => patch({ listShowAmounts: on })} />
            </label>
            <label className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2">
              <span className="text-sm">Include guests and walk-in givers</span>
              <Switch aria-label="Include guests and walk-in givers" checked={value.listIncludeGuests}
                onCheckedChange={(on) => patch({ listIncludeGuests: on })} />
            </label>
            <div className="space-y-2">
              <Label htmlFor="profile-intro">Intro text</Label>
              <Textarea id="profile-intro" rows={2} value={value.settings.introText}
                onChange={(e) => setSetting("introText", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-closing">Closing text</Label>
              <Textarea id="profile-closing" rows={2} value={value.settings.closingText}
                onChange={(e) => setSetting("closingText", e.target.value)} />
            </div>
          </div>
        )}
      </section>

      {canSetDefault && value.departmentId === null && (
        <label className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2">
          <span className="text-sm">
            Church default for {KIND_LABELS[value.kind].toLowerCase()}
            <span className="block text-xs text-muted-foreground">Campaigns that pick no profile follow this one.</span>
          </span>
          <Switch aria-label="Church default" checked={value.isChurchDefault}
            onCheckedChange={(on) => patch({ isChurchDefault: on })} />
        </label>
      )}

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>Cancel</Button>
        <Button type="submit" disabled={saving}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save profile
        </Button>
      </div>
    </form>
  );
}
