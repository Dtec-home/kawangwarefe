/**
 * "Moved in from other funds" (ADR-0025): money a fund transfer moved into the
 * campaign, one line per transfer, "From CHILDREN (Shamba)". It is part of
 * Raised but credits nobody, so it is listed apart from the givers.
 */

import { ArrowDownToLine } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatKes } from "@/lib/receipts/format";
import { formatEntryDate } from "@/lib/treasury/entry-dates";
import type { CampaignTransferLine } from "@/lib/types/fundraising";

export function MovedInCard({
  lines,
  showDates = true,
  className,
}: {
  lines: CampaignTransferLine[] | null | undefined;
  showDates?: boolean;
  className?: string;
}) {
  if (!lines || lines.length === 0) return null;
  const total = lines.reduce((sum, line) => sum + Number(line.amount), 0);
  return (
    <Card className={className} data-testid="moved-in">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ArrowDownToLine className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          Moved in from other funds
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <ul className="divide-y">
          {lines.map((line) => (
            <li key={line.id} className="flex items-baseline justify-between gap-3 py-2" data-testid="moved-in-line">
              <span className="min-w-0">
                <span className="block font-medium break-words">{line.label}</span>
                {showDates && (
                  <span className="block text-xs text-muted-foreground">{formatEntryDate(line.date)}</span>
                )}
              </span>
              <span className="font-semibold tabular-nums">{formatKes(line.amount)}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          {lines.length > 1 ? `${formatKes(total)} in all. ` : ""}
          Included in the amount raised. It came from church funds, so no giver is credited with it.
        </p>
      </CardContent>
    </Card>
  );
}
