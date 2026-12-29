"use client";

/** Typing in the department's own money, inside the Financial step. */

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  OWN_MONEY_DESCRIPTION_MAX_CHARS,
  OWN_MONEY_MAX_LINES,
  OWN_MONEY_NOTE_MAX_CHARS,
  OWN_MONEY_TITLE,
  isBlankRow,
  ownMoneyProblem,
  ownMoneyTotals,
  toOwnMoneyInputs,
  type OwnMoneyRow,
} from "@/lib/department-reports/own-money";
import type { FinancialDirection, ReportingPeriod } from "@/lib/department-reports/types";
import { formatKes } from "@/lib/receipts/format";
import { nairobiToday } from "@/lib/treasury/entry-dates";

import { moveRow, newRowKey } from "./helpers";
import { RowControls, moveFocusTarget, useFocusAfterRender } from "./row-controls";

const SELECT_CLASS =
  "border-input dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/50 block h-11 w-full min-w-0 rounded-md border bg-transparent px-3 text-base shadow-xs outline-none focus-visible:ring-[3px] md:h-9 md:text-sm";

interface OwnMoneySectionEditorProps {
  period: Pick<ReportingPeriod, "startDate" | "endDate">;
  rows: OwnMoneyRow[];
  onChange: (rows: OwnMoneyRow[]) => void;
}

export function OwnMoneySectionEditor({ period, rows, onChange }: OwnMoneySectionEditorProps) {
  const focusAfterRender = useFocusAfterRender();
  const full = rows.length >= OWN_MONEY_MAX_LINES;
  const total = ownMoneyTotals(toOwnMoneyInputs(rows, period));

  const update = (index: number, patch: Partial<OwnMoneyRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const add = () => {
    const today = nairobiToday();
    const date = today < period.startDate ? period.startDate : today > period.endDate ? period.endDate : today;
    const row: OwnMoneyRow = { key: newRowKey("own-money"), date, direction: "in", description: "", amount: "", note: "" };
    focusAfterRender(`${row.key}-description`);
    onChange([...rows, row]);
  };

  const remove = (index: number) => {
    const next = rows.filter((_, i) => i !== index);
    const neighbour = next[index] ?? next[index - 1];
    focusAfterRender(neighbour ? `${neighbour.key}-description` : "own-money-add");
    onChange(next);
  };

  const move = (index: number, delta: -1 | 1) => {
    const next = moveRow(rows, index, delta);
    focusAfterRender(moveFocusTarget(rows[index].key, index + delta, next.length, delta));
    onChange(next);
  };

  return (
    <section className="space-y-3 border-t pt-4" aria-labelledby="own-money-title" data-testid="own-money-editor">
      <div>
        <h3 id="own-money-title" className="font-semibold">{OWN_MONEY_TITLE}</h3>
        <p className="text-sm text-muted-foreground">
          Money your department handled itself, that never went through the church account. It has its own total and is
          never added to the figures above. Leave it empty if there was none.
        </p>
      </div>

      <ol className="space-y-3">
        {rows.map((row, index) => {
          const position = index + 1;
          const id = (field: string) => `${row.key}-${field}`;
          const problem = isBlankRow(row) ? null : ownMoneyProblem(row, period);
          const label = (field: string, text: string) => (
            <label htmlFor={id(field)} className="text-xs font-medium text-muted-foreground">
              <span className="sr-only">Other money {position} </span>
              {text}
            </label>
          );
          return (
            <li key={row.key}>
              <fieldset
                className="rounded-lg border bg-card p-3 shadow-xs"
                aria-describedby={problem ? id("problem") : undefined}
              >
                <legend className="sr-only">Other money {position}</legend>
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 pt-2 text-sm font-semibold break-words">
                    {row.description.trim() || `Row ${position}`}
                  </p>
                  <RowControls
                    noun="other money"
                    position={position}
                    count={rows.length}
                    idPrefix={row.key}
                    onMove={(delta) => move(index, delta)}
                    onRemove={() => remove(index)}
                  />
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-[9rem_7rem_minmax(0,2fr)_8rem_minmax(0,2fr)]">
                  <div className="space-y-1">
                    {label("date", "Date")}
                    <Input
                      id={id("date")}
                      type="date"
                      value={row.date}
                      min={period.startDate}
                      max={period.endDate}
                      onChange={(e) => update(index, { date: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    {label("direction", "In or out")}
                    <select
                      id={id("direction")}
                      value={row.direction}
                      className={SELECT_CLASS}
                      onChange={(e) => update(index, { direction: e.target.value as FinancialDirection })}
                    >
                      <option value="in">Money in</option>
                      <option value="out">Money out</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    {label("description", "Description")}
                    <Input
                      id={id("description")}
                      value={row.description}
                      maxLength={OWN_MONEY_DESCRIPTION_MAX_CHARS}
                      autoComplete="off"
                      placeholder="e.g. Camp fees"
                      onChange={(e) => update(index, { description: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    {label("amount", "Amount (KES)")}
                    <Input
                      id={id("amount")}
                      value={row.amount}
                      inputMode="decimal"
                      autoComplete="off"
                      onChange={(e) => update(index, { amount: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    {label("note", "Note")}
                    <Input
                      id={id("note")}
                      value={row.note}
                      maxLength={OWN_MONEY_NOTE_MAX_CHARS}
                      autoComplete="off"
                      placeholder="Optional"
                      onChange={(e) => update(index, { note: e.target.value })}
                    />
                  </div>
                </div>
                {problem ? (
                  <p id={id("problem")} className="mt-2 text-xs text-warning">
                    Not saved yet: {problem.charAt(0).toLowerCase() + problem.slice(1)}.
                  </p>
                ) : null}
              </fieldset>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button id="own-money-add" type="button" variant="outline" size="mobile-sm" onClick={add} disabled={full}>
          <Plus aria-hidden="true" />
          Add other money
        </Button>
        {full ? <p className="text-sm text-muted-foreground">You can list at most {OWN_MONEY_MAX_LINES} rows.</p> : null}
        {rows.length > 0 ? (
          <p className="text-sm tabular-nums" data-testid="own-money-total">
            In {formatKes(total.in)} · Out {formatKes(total.out)} · <strong>Left {formatKes(total.left)}</strong>
          </p>
        ) : null}
      </div>
    </section>
  );
}
