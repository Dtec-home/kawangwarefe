/**
 * The department's own money: money that never went through the church account.
 * Limits match `OWN_MONEY_*` in church_BE `department_reports/sections.py`.
 */

import type {
  FinancialDirection,
  ReportOwnMoneyLine,
  ReportOwnMoneyLineInput,
  ReportingPeriod,
} from "@/lib/department-reports/types";

export const OWN_MONEY_TITLE = "Other money, reported by the department";
export const OWN_MONEY_MAX_LINES = 100;
export const OWN_MONEY_DESCRIPTION_MAX_CHARS = 120;
export const OWN_MONEY_NOTE_MAX_CHARS = 300;
const MAX_AMOUNT = 100_000_000;

type PeriodDates = Pick<ReportingPeriod, "startDate" | "endDate">;

/** A row as the editor holds it; the amount stays text while typing. */
export interface OwnMoneyRow {
  key: string;
  date: string;
  direction: FinancialDirection;
  description: string;
  amount: string;
  note: string;
}

const plainAmount = (text: string) => text.replace(/[,\s]/g, "");

export function ownMoneyRowsFrom(lines: readonly ReportOwnMoneyLine[]): OwnMoneyRow[] {
  return lines
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(({ id, date, direction, description, amount, note }) => ({
      key: `own-money-${id}`, date, direction, description, amount, note,
    }));
}

/** A row just added and not typed in yet: ignored, never saved. */
export const isBlankRow = (row: OwnMoneyRow) => !row.description.trim() && !row.amount.trim() && !row.note.trim();

/** Why a row can't be saved yet, or null. */
export function ownMoneyProblem(row: OwnMoneyRow, period: PeriodDates): string | null {
  if (!row.description.trim()) return "Say what the money was for";
  const amount = plainAmount(row.amount);
  if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return "Enter an amount more than 0";
  if (Number(amount) > MAX_AMOUNT) return "That amount is too large";
  if (!row.date || row.date < period.startDate || row.date > period.endDate) return "Choose a date in the reporting period";
  return null;
}

/** Rows typed in but not complete: they are not saved, and the report can't be submitted with them. */
export const unfinishedRows = (rows: readonly OwnMoneyRow[], period: PeriodDates) =>
  rows.filter((row) => !isBlankRow(row) && ownMoneyProblem(row, period));

export function toOwnMoneyInputs(rows: readonly OwnMoneyRow[], period: PeriodDates): ReportOwnMoneyLineInput[] {
  return rows
    .filter((row) => !ownMoneyProblem(row, period))
    .map((row) => ({
      date: row.date,
      direction: row.direction,
      description: row.description.trim(),
      amount: plainAmount(row.amount),
      note: row.note.trim(),
    }));
}

/** Totals as strings, added in cents so no rounding creeps in. */
export function ownMoneyTotals(lines: readonly Pick<ReportOwnMoneyLine, "direction" | "amount">[]) {
  const cents = (way: FinancialDirection) =>
    lines.filter((l) => l.direction === way).reduce((sum, l) => sum + Math.round(Number(l.amount) * 100), 0);
  const moneyIn = cents("in");
  const moneyOut = cents("out");
  const text = (value: number) => (value / 100).toFixed(2);
  return { in: text(moneyIn), out: text(moneyOut), left: text(moneyIn - moneyOut) };
}
