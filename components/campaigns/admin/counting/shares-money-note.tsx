/**
 * "Shares money with …" (ADR-0021, D16): a department campaign can keep a
 * purpose campaign's gifts too, so both totals include them. Shown wherever a
 * campaign's total is read next to others, so nobody adds the totals up.
 */

import { Link2 } from "lucide-react";

import type { CampaignRef } from "@/lib/types/fundraising";
import { cn } from "@/lib/utils";

export function sharesMoneyText(campaigns: readonly CampaignRef[]): string {
  const names = campaigns.map((c) => c.title);
  const list = names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Shares money with ${list}. Its total includes the same gifts, so do not add the totals together.`;
}

export function SharesMoneyNote({
  campaigns,
  className,
}: {
  campaigns?: readonly CampaignRef[] | null;
  className?: string;
}) {
  if (!campaigns?.length) return null;
  return (
    <p className={cn("flex items-start gap-1.5 text-xs text-muted-foreground", className)} data-testid="shares-money">
      <Link2 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{sharesMoneyText(campaigns)}</span>
    </p>
  );
}
