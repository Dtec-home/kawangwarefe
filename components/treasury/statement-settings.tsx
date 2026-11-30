"use client";

/**
 * Cash statement settings (REPORTS_STATEMENT_WHATSAPP S2/S4): which purpose is
 * shown as the LCB block on the summary page. Staff can see the settings; only
 * the treasurer or an admin can change them (the backend refuses everyone else).
 */

import { useState } from "react";
import { useMutation, useQuery } from "@apollo/client/react";
import { AlertCircle, Landmark } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  GET_CASH_STATEMENT_SETTINGS,
  SET_STATEMENT_LCB_PURPOSE,
  type CashStatementSettingsData,
  type SetStatementLcbPurposeData,
  type SetStatementLcbPurposeVars,
} from "@/lib/graphql/statement-settings";

/** Select value for "no LCB block" (Radix Select cannot use an empty string). */
export const NO_LCB = "none";

export function LcbPurposeCard({ canEdit }: { canEdit: boolean }) {
  const { data, loading, error } = useQuery<CashStatementSettingsData>(GET_CASH_STATEMENT_SETTINGS, {
    fetchPolicy: "network-only",
  });
  const [setLcb, { loading: saving }] = useMutation<SetStatementLcbPurposeData, SetStatementLcbPurposeVars>(
    SET_STATEMENT_LCB_PURPOSE,
    { refetchQueries: [GET_CASH_STATEMENT_SETTINGS] },
  );
  const saved = data?.cashStatementSettings.lcbPurpose?.id ?? NO_LCB;
  // The user's unsaved choice; null = show what is saved.
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved;

  const handleSave = async () => {
    try {
      const { data: result } = await setLcb({ variables: { purposeId: value === NO_LCB ? null : value } });
      const response = result?.setStatementLcbPurpose;
      if (response?.success) {
        setDraft(null);
        toast.success(response.message);
      } else toast.error(response?.message ?? "Could not save the LCB purpose.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the LCB purpose.");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Landmark className="h-5 w-5" aria-hidden />
          LCB on the summary page
        </CardTitle>
        <CardDescription>
          The purpose shown on its own as the LCB block, under the trust funds remitted. Its money stays in its
          department&apos;s column. Choose &quot;No LCB block&quot; to hide it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <Skeleton className="h-9 w-72" />
        ) : error ? (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Could not load the settings</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="lcb-purpose">LCB purpose</Label>
              <Select value={value} onValueChange={setDraft} disabled={!canEdit || saving}>
                <SelectTrigger id="lcb-purpose" className="w-72" aria-label="LCB purpose">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_LCB}>No LCB block</SelectItem>
                  {data?.cashStatementSettings.purposes.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.departmentName} – {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {canEdit && (
              <Button onClick={handleSave} disabled={saving || value === saved}>
                {saving ? "Saving…" : "Save LCB purpose"}
              </Button>
            )}
          </div>
        )}
        {!canEdit && (
          <p className="text-xs text-muted-foreground">Only the treasurer or an admin can change this.</p>
        )}
      </CardContent>
    </Card>
  );
}
