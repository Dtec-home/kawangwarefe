/**
 * What counts towards a campaign, on the create and edit form (ADR-0013, ADR-0021).
 *
 * Scope: gifts to this campaign, all department giving, or (with
 * CAMPAIGN_PURPOSE_SCOPE_ENABLED) all giving to one purpose. Department and
 * purpose campaigns also choose how far back they count (D8). A purpose
 * campaign in a department that already has a department campaign chooses
 * whether that campaign keeps the purpose's money too (D16); the preview shows
 * both totals before anything is saved. The backend re-checks every rule.
 */

"use client";

import { useEffect } from "react";
import { useQuery } from "@apollo/client/react";
import { Controller, useWatch, type Control, type UseFormSetValue } from "react-hook-form";
import { Info, Loader2, TriangleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  GET_CAMPAIGN_SCOPE_ENABLED,
  GET_CAMPAIGN_SCOPE_PREVIEW,
  type CampaignScopeEnabledData,
  type CampaignScopePreviewData,
  type CampaignScopePreviewVars,
} from "@/lib/graphql/fundraising/campaign-scope";
import { formatKes } from "@/lib/receipts/format";
import { cn } from "@/lib/utils";

import type { CampaignFormValues } from "../form/campaign-form-schema";
import { FieldError } from "../form/field-error";
import {
  ALL_COUNTING_MODES,
  COUNT_FROM_MODES,
  COUNTING_MODES,
  countFromLabel,
  countingModeHint,
  countingModeLabel,
  isAutoMode,
} from "./counting-mode";

interface CampaignScopeFieldsProps {
  control: Control<CampaignFormValues>;
  setValue: UseFormSetValue<CampaignFormValues>;
  editable: boolean;
  departmentName?: string;
  purposeName?: string;
  /** Editing: the campaign's id, so the preview counts its own gifts and is not its own conflict. */
  campaignId?: string | null;
  countFromDateError?: string;
}

function Choice({
  name,
  value,
  checked,
  disabled,
  onChange,
  title,
  hint,
}: {
  name: string;
  value: string;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
  title: string;
  hint?: string;
}) {
  return (
    <label
      className={cn(
        "flex flex-col gap-1 rounded-lg border p-3 text-sm transition-colors",
        "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
        checked ? "border-primary bg-primary/10" : "hover:bg-muted",
        disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="sr-only"
      />
      <span className="font-medium">{title}</span>
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export function CampaignScopeFields({
  control,
  setValue,
  editable,
  departmentName,
  purposeName,
  campaignId = null,
  countFromDateError,
}: CampaignScopeFieldsProps) {
  const { data: flag } = useQuery<CampaignScopeEnabledData>(GET_CAMPAIGN_SCOPE_ENABLED);
  const scopeEnabled = flag?.campaignScopeEnabled ?? false;
  const [categoryId, purposeId, countingMode, countFromMode, countFromDate, keep] = useWatch({
    control,
    name: ["categoryId", "purposeId", "countingMode", "countFromMode", "countFromDate", "alsoInDepartmentCampaign"],
  });
  const modes = scopeEnabled || countingMode === "PURPOSE" ? ALL_COUNTING_MODES : COUNTING_MODES;
  const auto = isAutoMode(countingMode);

  // A whole-department campaign has no purpose (ADR-0021); only a purpose campaign keeps the overlap.
  useEffect(() => {
    if (!editable || !scopeEnabled) return;
    if (countingMode === "DEPARTMENT" && purposeId) setValue("purposeId", "");
    if (countingMode !== "PURPOSE" && keep) setValue("alsoInDepartmentCampaign", false);
  }, [editable, scopeEnabled, countingMode, purposeId, keep, setValue]);

  const ready =
    scopeEnabled &&
    auto &&
    Boolean(categoryId) &&
    (countingMode !== "PURPOSE" || Boolean(purposeId)) &&
    (countFromMode !== "DATE" || Boolean(countFromDate));
  const variables: CampaignScopePreviewVars = {
    categoryId,
    purposeId: countingMode === "PURPOSE" ? purposeId || null : null,
    countingMode,
    countFromMode,
    countFromDate: countFromMode === "DATE" ? countFromDate || null : null,
    alsoInDepartmentCampaign: countingMode === "PURPOSE" && keep,
    excludeCampaignId: campaignId,
  };
  const { data: previewData, loading: previewLoading } = useQuery<CampaignScopePreviewData, CampaignScopePreviewVars>(
    GET_CAMPAIGN_SCOPE_PREVIEW,
    { variables, skip: !ready || !editable, fetchPolicy: "cache-and-network" },
  );
  const preview = previewData?.campaignScopePreview;
  const departmentCampaign = preview?.departmentCampaign ?? null;

  return (
    <div className="space-y-4" data-testid="campaign-scope">
      <Controller
        control={control}
        name="countingMode"
        render={({ field }) => (
          <div
            role="radiogroup"
            aria-label="What counts towards this campaign"
            className={cn("grid gap-3", modes.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}
          >
            {modes.map((mode) => (
              <Choice
                key={mode}
                name="countingMode"
                value={mode}
                checked={field.value === mode}
                disabled={!editable}
                onChange={() => field.onChange(mode)}
                title={countingModeLabel(mode, departmentName, mode === "PURPOSE" ? purposeName : null)}
                hint={countingModeHint(mode, departmentName, mode === "PURPOSE" ? purposeName : null)}
              />
            ))}
          </div>
        )}
      />

      {scopeEnabled && countingMode === "PURPOSE" && !purposeId ? (
        <p className="text-sm text-destructive">Choose the purpose above.</p>
      ) : null}

      {scopeEnabled && auto ? (
        <fieldset className="space-y-2" disabled={!editable}>
          <legend className="text-sm font-medium">Count past giving</legend>
          <Controller
            control={control}
            name="countFromMode"
            render={({ field }) => (
              <div role="radiogroup" aria-label="Count past giving" className="grid gap-3 sm:grid-cols-3">
                {COUNT_FROM_MODES.map((mode) => (
                  <Choice
                    key={mode}
                    name="countFromMode"
                    value={mode}
                    checked={field.value === mode}
                    disabled={!editable}
                    onChange={() => field.onChange(mode)}
                    title={countFromLabel(mode)}
                  />
                ))}
              </div>
            )}
          />
          {countFromMode === "DATE" ? (
            <div className="max-w-xs space-y-1">
              <Label htmlFor="campaign-count-from">Count gifts from</Label>
              <Controller
                control={control}
                name="countFromDate"
                render={({ field }) => (
                  <Input
                    id="campaign-count-from"
                    type="date"
                    value={field.value}
                    onChange={field.onChange}
                    aria-invalid={countFromDateError ? true : undefined}
                  />
                )}
              />
              <FieldError message={countFromDateError} />
            </div>
          ) : null}
        </fieldset>
      ) : null}

      {scopeEnabled && countingMode === "PURPOSE" && departmentCampaign ? (
        <fieldset className="space-y-2" disabled={!editable}>
          <legend className="text-sm font-medium">
            {departmentCampaign.title} already counts all {departmentName || "department"} giving
          </legend>
          <Controller
            control={control}
            name="alsoInDepartmentCampaign"
            render={({ field }) => (
              <div role="radiogroup" aria-label="Where this purpose's money counts" className="grid gap-3 sm:grid-cols-2">
                <Choice
                  name="alsoInDepartmentCampaign"
                  value="move"
                  checked={!field.value}
                  disabled={!editable}
                  onChange={() => field.onChange(false)}
                  title="Move it to this campaign only"
                  hint={`${departmentCampaign.title} stops counting ${purposeName || "this purpose"}.`}
                />
                <Choice
                  name="alsoInDepartmentCampaign"
                  value="keep"
                  checked={field.value}
                  disabled={!editable}
                  onChange={() => field.onChange(true)}
                  title={`Also keep this purpose's money in ${departmentCampaign.title}`}
                  hint="Both campaigns show these gifts. Their totals overlap, so do not add them together."
                />
              </div>
            )}
          />
        </fieldset>
      ) : null}

      {ready && editable ? (
        <div aria-live="polite" data-testid="campaign-scope-preview">
          {previewLoading && !preview ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Working out the totals…
            </p>
          ) : preview?.conflict ? (
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertTitle>This campaign cannot go live as it is</AlertTitle>
              <AlertDescription>{preview.conflict}</AlertDescription>
            </Alert>
          ) : preview ? (
            <Alert>
              <Info />
              <AlertTitle>Starts with {formatKes(preview.startingTotal)}</AlertTitle>
              <AlertDescription>
                <p>
                  {preview.startingCount} past gift{preview.startingCount === 1 ? "" : "s"} counted when it is approved.
                </p>
                {departmentCampaign && preview.departmentTotalNow && preview.departmentTotalAfter ? (
                  <p data-testid="campaign-scope-department-change">
                    {departmentCampaign.title}: {formatKes(preview.departmentTotalNow)} now,{" "}
                    {formatKes(preview.departmentTotalAfter)} after.
                  </p>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
