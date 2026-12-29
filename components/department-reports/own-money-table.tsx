/** The department's own money, read-only. Shown apart from the figures from the church books. */

import { OWN_MONEY_TITLE, ownMoneyTotals } from "@/lib/department-reports/own-money";
import type { ReportOwnMoneyLine } from "@/lib/department-reports/types";
import { formatKes } from "@/lib/receipts/format";
import { formatDueDate } from "@/components/department-reports/editor/helpers";

export function OwnMoneyTable({ lines }: { lines: readonly ReportOwnMoneyLine[] }) {
  const rows = lines.slice().sort((a, b) => a.order - b.order);
  const total = ownMoneyTotals(rows);
  return (
    <div className="space-y-1 pt-2" data-testid="report-own-money">
      <h4 className="text-sm font-semibold">{OWN_MONEY_TITLE}</h4>
      <p className="text-xs text-muted-foreground">Not from the church books, and not in the totals above.</p>
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-sm" aria-label={OWN_MONEY_TITLE}>
          <thead className="bg-muted/50 text-left">
            <tr>
              <th scope="col" className="p-2 font-semibold">Date</th>
              <th scope="col" className="p-2 font-semibold">Description</th>
              <th scope="col" className="p-2 text-right font-semibold">In</th>
              <th scope="col" className="p-2 text-right font-semibold">Out</th>
              <th scope="col" className="p-2 font-semibold">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="p-2 whitespace-nowrap">{formatDueDate(row.date)}</td>
                <td className="p-2 break-words">{row.description}</td>
                <td className="p-2 text-right tabular-nums">{row.direction === "in" ? formatKes(row.amount) : ""}</td>
                <td className="p-2 text-right tabular-nums">{row.direction === "out" ? formatKes(row.amount) : ""}</td>
                <td className="p-2 break-words text-muted-foreground">{row.note}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t bg-muted/50 font-semibold">
            <tr>
              <th scope="row" colSpan={2} className="p-2 text-left">Total</th>
              <td className="p-2 text-right tabular-nums">{formatKes(total.in)}</td>
              <td className="p-2 text-right tabular-nums">{formatKes(total.out)}</td>
              <td className="p-2">Left: {formatKes(total.left)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
