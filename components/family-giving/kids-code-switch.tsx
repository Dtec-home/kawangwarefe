"use client";

/**
 * The children's code switch (ADR-0027, K2): on a campaign, a department or a
 * purpose. When on, "<code>-KIDS" on Pay Bill (and "For my children" on the
 * web, the desk and USSD) gives for the payer's children, who are then shown
 * on campaign leaderboards as "Baraka W.". Admin or treasurer only.
 */

import { useMutation } from "@apollo/client/react";
import { Baby } from "lucide-react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { SET_KIDS_CODE, type KidsCodeTarget } from "@/lib/graphql/child-giving";

export interface KidsCodeSwitchProps {
  target: KidsCodeTarget;
  id: string;
  name: string;
  on: boolean;
  /** The code shown when on, e.g. "SHAMBA-KIDS" */
  kidsCode?: string | null;
  canSwitch: boolean;
  onChanged?: () => void;
}

export function KidsCodeSwitch({ target, id, name, on, kidsCode, canSwitch, onChanged }: KidsCodeSwitchProps) {
  const [setKidsCode, { loading }] = useMutation(SET_KIDS_CODE);

  const toggle = async (next: boolean) => {
    try {
      const { data } = await setKidsCode({ variables: { target, id, on: next } });
      const result = data?.setKidsCode;
      if (result?.success) {
        toast.success(result.message);
        onChanged?.();
      } else {
        toast.error(result?.message ?? "Could not change the children's code.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change the children's code.");
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" data-testid={`kids-code-${target.toLowerCase()}`}>
      <label className="flex items-center gap-2">
        <Switch
          checked={on}
          disabled={!canSwitch || loading}
          onCheckedChange={toggle}
          aria-label={`Children's code: ${name}`}
        />
        <Baby className="h-4 w-4 text-muted-foreground" aria-hidden />
        Children&apos;s code
      </label>
      {on && kidsCode ? (
        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs" data-testid="kids-code-value">
          {kidsCode}
        </span>
      ) : null}
      <span className="w-full text-xs text-muted-foreground">
        {on
          ? `Parents who pay to ${kidsCode || "this code"} give for their children; the children are credited.`
          : "Off: every gift here is the giver's own."}
      </span>
    </div>
  );
}
