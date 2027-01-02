"use client";

/** Send receipts to givers whose number we only know from M-Pesa. Off until switched on. */

import { useMutation, useQuery } from "@apollo/client/react";
import { toast } from "sonner";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { GIVER_MESSAGE_SETTINGS, SET_RECEIPTS_TO_LOOKED_UP } from "@/lib/graphql/church-roll";

export function LookedUpReceiptsSwitch() {
  const { data, refetch } = useQuery(GIVER_MESSAGE_SETTINGS, { fetchPolicy: "network-only" });
  const [save, { loading }] = useMutation(SET_RECEIPTS_TO_LOOKED_UP);
  const settings = data?.giverMessageSettings;

  const change = async (enabled: boolean) => {
    try {
      const result = (await save({ variables: { enabled } })).data?.setReceiptsToLookedUpNumbers;
      if (result?.success) toast.success(result.message);
      else toast.error(result?.message ?? "Could not save");
      await refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3">
        <Switch
          id="looked-up-receipts"
          checked={settings?.receiptsToLookedUpNumbers ?? false}
          disabled={!settings || loading}
          onCheckedChange={(on) => void change(on)}
        />
        <Label htmlFor="looked-up-receipts">Send receipts to givers who never registered</Label>
      </div>
      <p className="text-sm text-muted-foreground">
        Each new Pay Bill gift gets one receipt SMS, at the number it was paid from.
        {settings ? ` ${settings.lookedUpPeople} people can be reached this way today.` : ""} Past gifts are not
        included, and these numbers are never used for announcements.
      </p>
    </div>
  );
}
