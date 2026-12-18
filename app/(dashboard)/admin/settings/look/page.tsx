/**
 * /admin/settings/look — the look for everyone (UI revamp S3, US-C5, US-C6).
 *
 * Admins only (the server refuses everyone else). Sets the look for people who
 * have not chosen, whether people may choose at all, and whether the "Try the
 * new look" banner shows. Shows how many people use each look and why people
 * went back to classic: counts and comments only, never names (D12).
 * Reachable in both looks, so an admin can always undo a setting.
 */

"use client";

import { ShieldAlert } from "lucide-react";
import { useMutation, useQuery } from "@apollo/client/react";
import { toast } from "sonner";

import { AdminProtectedRoute } from "@/components/auth/admin-protected-route";
import { AdminLayout } from "@/components/layouts/admin-layout";
import { SWITCH_BACK_REASONS } from "@/components/ui-look/switch-back-dialog";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { ErrorState } from "@/components/ui/error-state";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useUserRole } from "@/lib/hooks/use-user-role";
import {
  GET_UI_LOOK,
  GET_UI_ROLLOUT,
  UPDATE_UI_ROLLOUT,
  type UiRolloutData,
  type UiRolloutInput,
} from "@/lib/ui-look/graphql";

const REASON_LABELS: Record<string, string> = Object.fromEntries(SWITCH_BACK_REASONS.map((r) => [r.value, r.label]));

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function LookForEveryone() {
  const { confirm, ConfirmDialog } = useConfirmDialog();
  const { data, loading, error, refetch } = useQuery<{ uiRollout: UiRolloutData }>(GET_UI_ROLLOUT, {
    fetchPolicy: "cache-and-network",
  });
  const [update, { loading: saving }] = useMutation<{ updateUiRollout: UiRolloutData }, { input: UiRolloutInput }>(
    UPDATE_UI_ROLLOUT,
    {
      // The settings have no id, so put the saved answer back on the page ourselves.
      update(cache, { data: saved }) {
        if (saved?.updateUiRollout) cache.writeQuery({ query: GET_UI_ROLLOUT, data: { uiRollout: saved.updateUiRollout } });
      },
      // The admin's own look may follow the new default.
      refetchQueries: [{ query: GET_UI_LOOK }],
    },
  );

  if (loading && !data) return <Skeleton className="h-96 w-full" />;
  if (error && !data) {
    return (
      <ErrorState
        title="We couldn't load the look settings"
        description="Check your connection and try again. Nothing has been changed."
        onRetry={() => refetch()}
      />
    );
  }
  const rollout = data!.uiRollout;

  const save = async (input: UiRolloutInput, done: string) => {
    try {
      await update({ variables: { input } });
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save. Nothing has been changed.");
    }
  };

  const chooseDefault = async (look: "CLASSIC" | "NEW") => {
    if (look === rollout.defaultLook) return;
    const ok = await confirm({
      title: look === "NEW" ? "Make the new look the default?" : "Make the classic look the default?",
      description: `Everyone who has not chosen a look (${rollout.counts.following} now) will see the ${
        look === "NEW" ? "new" : "classic"
      } look on their next page. People who chose a look keep it.`,
      confirmText: look === "NEW" ? "Use the new look" : "Use the classic look",
      cancelText: "Cancel",
    });
    if (ok) await save({ defaultLook: look }, "Default look saved");
  };

  const setChoice = async (allow: boolean) => {
    if (!allow) {
      const ok = await confirm({
        title: "Stop people choosing their look?",
        description: `Everyone will see the ${rollout.defaultLook === "NEW" ? "new" : "classic"} look, including the ${
          rollout.counts.onNew + rollout.counts.onClassic
        } people who chose one. Their choice is kept and comes back if you turn choosing on again.`,
        confirmText: "Stop choosing",
        cancelText: "Cancel",
      });
      if (!ok) return;
    }
    await save({ allowChoice: allow }, allow ? "People may choose their look" : "Everyone sees the default look");
  };

  const reasons = rollout.recentReasons.filter((r) => r.count > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Look for everyone"
        description="Choose the look for people who haven't picked one, and see how the new look is going."
      />

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold leading-none">Settings</h2>
        </CardHeader>
        <CardContent className="space-y-5">
          <fieldset className="space-y-2" disabled={saving}>
            <legend className="text-sm font-medium">Default look</legend>
            <p className="text-sm text-muted-foreground">For everyone who hasn&apos;t chosen a look.</p>
            <div className="flex flex-wrap gap-4">
              {(["CLASSIC", "NEW"] as const).map((look) => (
                <label key={look} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="default-look"
                    checked={rollout.defaultLook === look}
                    onChange={() => void chooseDefault(look)}
                  />
                  {look === "NEW" ? "New" : "Classic"}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="allow-choice">Let people choose their look</Label>
              <p className="text-sm text-muted-foreground">When off, everyone sees the default look and has no switch.</p>
            </div>
            <Switch id="allow-choice" checked={rollout.allowChoice} disabled={saving} onCheckedChange={(on) => void setChoice(on)} />
          </div>

          <div className="flex items-start justify-between gap-4">
            <div>
              <Label htmlFor="show-banner">Show the “Try the new look” banner</Label>
              <p className="text-sm text-muted-foreground">
                Shown once to people on the classic look who haven&apos;t chosen; “Not now” hides it for 14 days.
              </p>
            </div>
            <Switch
              id="show-banner"
              checked={rollout.showBanner}
              disabled={saving}
              onCheckedChange={(on) => void save({ showBanner: on }, on ? "Banner switched on" : "Banner switched off")}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold leading-none">Who uses which look</h2>
        </CardHeader>
        <CardContent className="space-y-5">
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Count label="Chose the new look" value={rollout.counts.onNew} />
            <Count label="Chose classic" value={rollout.counts.onClassic} />
            <Count label="Follow the default" value={rollout.counts.following} />
            <Count label="Went back to classic (30 days)" value={rollout.counts.switchedBack30d} />
          </dl>

          <div>
            <h3 className="mb-2 text-sm font-medium">Why people went back (30 days)</h3>
            {reasons.length === 0 ? (
              <p className="text-sm text-muted-foreground">No reasons given yet.</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {reasons.map((r) => (
                  <li key={r.reason} className="flex justify-between gap-4 rounded-md bg-muted/50 px-3 py-1.5">
                    <span>{REASON_LABELS[r.reason] ?? r.reason}</span>
                    <span className="font-semibold tabular-nums">{r.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-medium">Recent comments</h3>
            {rollout.recentComments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No comments yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {rollout.recentComments.map((comment, i) => (
                  <li key={i} className="rounded-md border px-3 py-2">
                    {comment}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </CardContent>
      </Card>
      <ConfirmDialog />
    </div>
  );
}

function AdminsOnly() {
  const { isAdmin, loading } = useUserRole();
  if (loading) return <Skeleton className="h-96 w-full" />;
  if (!isAdmin) {
    return (
      <Empty
        icon={ShieldAlert}
        title="Only admins set the look for everyone"
        description="You can still choose your own look in your account menu."
      />
    );
  }
  return <LookForEveryone />;
}

export default function LookSettingsPage() {
  return (
    <AdminProtectedRoute requiredAccess="staff">
      <AdminLayout>
        <AdminsOnly />
      </AdminLayout>
    </AdminProtectedRoute>
  );
}
