"use client";

/**
 * Per purpose: the children's code switch (ADR-0027, admin or treasurer) and
 * the "Children paid for" list with a CSV export (ADR-0026, US-C8).
 */

import { useState } from "react";
import { useLazyQuery } from "@apollo/client/react";
import { Baby, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { KidsCodeSwitch } from "@/components/family-giving/kids-code-switch";
import { CHILDREN_PAID_FOR, type ChildPaidRow } from "@/lib/graphql/child-giving";
import { formatKes } from "@/lib/receipts/format";

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function childrenPaidForCsv(rows: ChildPaidRow[]): string {
  const header = ["Child", "Member number", "Parents", "Total (KES)", "Gifts", "Last gift"];
  const body = rows.map((r) => [r.childName, r.memberNumber, r.parentNames.join("; "), r.total, r.gifts,
    r.lastGivenAt.slice(0, 10)]);
  return [header, ...body].map((row) => row.map(csvCell).join(",")).join("\n");
}

export function PurposeChildrenControls({
  purposeId,
  purposeName,
  kidsCodeOn,
  kidsCode,
  canSwitch,
  onChanged,
}: {
  purposeId: string;
  purposeName: string;
  kidsCodeOn: boolean;
  kidsCode?: string | null;
  canSwitch: boolean;
  onChanged?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [load, { data, loading, error }] = useLazyQuery(CHILDREN_PAID_FOR, { fetchPolicy: "network-only" });
  const rows = data?.childrenPaidFor ?? [];

  const show = () => {
    setOpen(true);
    void load({ variables: { purposeId } });
  };

  const download = () => {
    const blob = new Blob([childrenPaidForCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `children-paid-for-${purposeName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <KidsCodeSwitch
        target="PURPOSE"
        id={purposeId}
        name={purposeName}
        on={kidsCodeOn}
        kidsCode={kidsCode}
        canSwitch={canSwitch}
        onChanged={onChanged}
      />
      {kidsCodeOn && (
        <Button size="sm" variant="ghost" onClick={show} className="h-7 gap-1 text-xs">
          <Baby className="h-3.5 w-3.5" aria-hidden /> Children paid for
        </Button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Children paid for: {purposeName}</DialogTitle>
            <DialogDescription>Everything given for each child, whoever paid.</DialogDescription>
          </DialogHeader>
          {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
          {!loading && !error && rows.length === 0 && (
            <p className="text-sm text-muted-foreground">No gifts for children yet.</p>
          )}
          {rows.length > 0 && (
            <>
              <div className="max-h-[60vh] overflow-y-auto">
                <Table aria-label="Children paid for">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Child</TableHead>
                      <TableHead>Parents</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Gifts</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow key={r.childId}>
                        <TableCell className="font-medium">{r.childName}</TableCell>
                        <TableCell>{r.parentNames.join(", ")}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatKes(r.total)}</TableCell>
                        <TableCell className="text-right tabular-nums">{r.gifts}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="flex justify-end">
                <Button size="sm" variant="outline" onClick={download} className="gap-1">
                  <Download className="h-4 w-4" aria-hidden /> Download CSV
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
