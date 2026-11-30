/**
 * What counts towards a campaign, and the four-eyes change after approval
 * (ADR-0013, DEPARTMENT_CAMPAIGNS DC-4, decision D9).
 *
 * Draft and awaiting approval: the mode is set on the campaign form. Once the
 * campaign is live, a manager asks for the other mode; a second admin or pastor
 * (`canApproveCountingMode`: neither the requester nor the creator) approves or
 * turns it down; the requester may withdraw it. The backend re-checks every rule.
 *
 * A closed campaign keeps receiving money and keeps its department's slot, so a
 * closed department-backed campaign still offers the change back to its own
 * gifts (the go-live rollback). A closed gifts-only campaign is not offered
 * department counting: it would take the department's money after closing.
 */

"use client";

import { useState } from "react";
import { useApolloClient } from "@apollo/client/react";
import type { DocumentNode } from "graphql";
import { ArrowLeftRight, CheckCircle2, Hourglass, Loader2, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  APPROVE_CAMPAIGN_COUNTING_MODE,
  REJECT_CAMPAIGN_COUNTING_MODE,
  REQUEST_CAMPAIGN_COUNTING_MODE,
  type CampaignActionData,
} from "@/lib/graphql/fundraising/campaigns";
import type { Campaign, CampaignCountFrom, CampaignCountingMode } from "@/lib/types/fundraising";

import {
  countingChangeEffect,
  countingIsOnForm,
  countingModeHint,
  countingModeLabel,
  countFromLabel,
  isAutoMode,
  lowerFirst,
} from "./counting-mode";
import { SharesMoneyNote } from "./shares-money-note";

type CountingCampaign = Pick<
  Campaign,
  | "id"
  | "status"
  | "categoryName"
  | "purposeId"
  | "purposeName"
  | "countingMode"
  | "countFromMode"
  | "countFromDate"
  | "overlapsWith"
  | "requestedCountingMode"
  | "countingModeRequestedBy"
  | "canApproveCountingMode"
>;

type Step = "request" | "approve" | "reject" | "withdraw" | null;

interface CampaignCountingCardProps {
  campaign: CountingCampaign;
  onChanged: () => void;
}

/**
 * The change offered after approval: an automatic campaign back to its own
 * gifts; a gifts-only one to all giving to its purpose (when it has one) or to
 * its department. Asking for "department" on a campaign with a purpose meant
 * the old rule (also every untargeted gift, all history), which pulled other
 * welfare cases into BOSIBORI on 2026-11-30.
 */
function otherMode(mode: CampaignCountingMode, hasPurpose: boolean): CampaignCountingMode {
  if (mode !== "TAGGED") return "TAGGED";
  return hasPurpose ? "PURPOSE" : "DEPARTMENT";
}

const COUNT_FROM_CHOICES: readonly CampaignCountFrom[] = ["START", "DATE", "ALL"];

export function CampaignCountingCard({ campaign, onChanged }: CampaignCountingCardProps) {
  const client = useApolloClient();
  const [step, setStep] = useState<Step>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const department = campaign.categoryName;
  const requested = campaign.requestedCountingMode;
  const target = requested ?? otherMode(campaign.countingMode, Boolean(campaign.purposeId));
  const [countFrom, setCountFrom] = useState<CampaignCountFrom>("START");
  const [countFromDate, setCountFromDate] = useState("");

  const close = () => {
    setStep(null);
    setReason("");
    setCountFrom("START");
    setCountFromDate("");
  };

  const run = async (mutation: DocumentNode, field: string, variables: Record<string, string>, failed: string) => {
    setBusy(true);
    try {
      const { data } = await client.mutate<CampaignActionData>({ mutation, variables: { id: campaign.id, ...variables } });
      const response = data?.[field];
      if (response?.success) {
        toast.success(response.message);
        close();
        onChanged();
      } else {
        toast.error(response?.message || failed);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : failed);
    } finally {
      setBusy(false);
    }
  };

  const confirm = () => {
    if (step === "request") {
      if (!isAutoMode(target)) {
        return run(REQUEST_CAMPAIGN_COUNTING_MODE, "requestCampaignCountingMode", { mode: target }, "Could not send the request");
      }
      if (countFrom === "DATE" && !countFromDate) {
        toast.error("Choose the date to count gifts from.");
        return;
      }
      return run(
        REQUEST_CAMPAIGN_COUNTING_MODE,
        "requestCampaignCountingMode",
        { mode: target, countFromMode: countFrom, ...(countFrom === "DATE" ? { countFromDate } : {}) },
        "Could not send the request",
      );
    }
    if (step === "approve") {
      return run(APPROVE_CAMPAIGN_COUNTING_MODE, "approveCampaignCountingMode", {}, "Could not approve the change");
    }
    return run(
      REJECT_CAMPAIGN_COUNTING_MODE,
      "rejectCampaignCountingMode",
      { reason: reason.trim() },
      step === "withdraw" ? "Could not withdraw the request" : "Could not turn the change down",
    );
  };

  const onForm = countingIsOnForm(campaign.status);
  const closed = campaign.status === "CLOSED";
  const closedDepartment = closed && campaign.countingMode === "DEPARTMENT";

  return (
    <Card data-testid="campaign-counting">
      <CardHeader>
        <CardTitle>What counts towards this campaign</CardTitle>
        <CardDescription>{countingModeLabel(campaign.countingMode, department, campaign.purposeName)}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {countingModeHint(campaign.countingMode, department, campaign.purposeName)}
        </p>
        {isAutoMode(campaign.countingMode) && campaign.countFromMode ? (
          <p className="text-xs text-muted-foreground" data-testid="campaign-count-from">
            Counts {campaign.countFromMode === "DATE" && campaign.countFromDate
              ? `gifts from ${campaign.countFromDate}`
              : lowerFirst(countFromLabel(campaign.countFromMode))}
            .
          </p>
        ) : null}
        <SharesMoneyNote campaigns={campaign.overlapsWith} />

        {onForm ? (
          <p className="text-xs text-muted-foreground">
            Set on the campaign form until the campaign is approved.
          </p>
        ) : requested ? (
          <Alert>
            <Hourglass />
            <AlertTitle>Waiting for a second approver</AlertTitle>
            <AlertDescription>
              Change to “{countingModeLabel(requested, department, campaign.purposeName)}”
              {campaign.countingModeRequestedBy ? `, asked by ${campaign.countingModeRequestedBy}` : ""}.
              {campaign.canApproveCountingMode
                ? ""
                : " Another admin or pastor, not the person who asked or created the campaign, must approve it."}
            </AlertDescription>
            <div className="col-start-2 mt-2 flex flex-wrap gap-2">
              {campaign.canApproveCountingMode ? (
                <>
                  <Button size="sm" disabled={busy} onClick={() => setStep("approve")}>
                    <CheckCircle2 className="size-4" /> Approve change
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => setStep("reject")}>
                    <XCircle className="size-4" /> Turn down
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="outline" disabled={busy} onClick={() => setStep("withdraw")}>
                  <XCircle className="size-4" /> Withdraw request
                </Button>
              )}
            </div>
          </Alert>
        ) : closed && !closedDepartment ? null : (
          <>
            {closedDepartment ? (
              <p className="text-xs text-muted-foreground" data-testid="closed-department-note">
                This campaign is closed but still counts every {department || "department"} gift until it is
                switched back to its own gifts.
              </p>
            ) : null}
            <Button variant="outline" size="sm" disabled={busy} onClick={() => setStep("request")}>
              <ArrowLeftRight className="size-4" /> Ask to count{" "}
              {lowerFirst(countingModeLabel(target, department, campaign.purposeName))}
            </Button>
          </>
        )}
      </CardContent>

      <AlertDialog open={step === "request" || step === "approve"} onOpenChange={(open) => !open && close()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {step === "approve" ? "Approve the change?" : "Ask for this change?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Count “{countingModeLabel(target, department, campaign.purposeName)}”. {countingChangeEffect(target, department)}
              {step === "request" ? " Another admin or pastor must approve it before anything changes." : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {step === "request" && isAutoMode(target) ? (
            <fieldset className="space-y-2" data-testid="counting-count-from">
              <legend className="text-sm font-medium">Count past giving</legend>
              <div role="radiogroup" aria-label="Count past giving" className="space-y-1">
                {COUNT_FROM_CHOICES.map((mode) => (
                  <label key={mode} className="flex items-center gap-2 text-sm">
                    <input
                      type="radio"
                      name="counting-count-from"
                      value={mode}
                      checked={countFrom === mode}
                      onChange={() => setCountFrom(mode)}
                    />
                    {countFromLabel(mode)}
                  </label>
                ))}
              </div>
              {countFrom === "DATE" ? (
                <div className="max-w-xs space-y-1">
                  <Label htmlFor="counting-count-from-date">Count gifts from</Label>
                  <Input
                    id="counting-count-from-date"
                    type="date"
                    value={countFromDate}
                    onChange={(e) => setCountFromDate(e.target.value)}
                  />
                </div>
              ) : null}
              <p className="text-xs text-muted-foreground">
                Gifts counted when the change is approved stay counted, even if the dates are edited later.
              </p>
            </fieldset>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void confirm(); }}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {step === "approve" ? "Approve change" : "Send for approval"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={step === "reject" || step === "withdraw"} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{step === "withdraw" ? "Withdraw the request" : "Turn the change down"}</DialogTitle>
            <DialogDescription>The campaign keeps counting as it does now. The reason goes to the audit log.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="counting-reason">Reason</Label>
            <Textarea
              id="counting-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Wait until the land committee agrees"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={close}>
              Cancel
            </Button>
            <Button disabled={busy || !reason.trim()} onClick={() => void confirm()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : null}
              {step === "withdraw" ? "Withdraw request" : "Turn down"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
