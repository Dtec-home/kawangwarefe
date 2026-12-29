/** The department's own money: typing, totals, what is saved, and the preview. */
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { OwnMoneySectionEditor } from "@/components/department-reports/editor/own-money-section";
import { ReportEditorView } from "@/components/department-reports/editor/report-editor";
import { ReportPreview } from "@/components/department-reports/report-preview";
import {
  OWN_MONEY_MAX_LINES,
  ownMoneyProblem,
  ownMoneyTotals,
  toOwnMoneyInputs,
  type OwnMoneyRow,
} from "@/lib/department-reports/own-money";
import { completeReport as makeReport, SERVER_SPECS } from "./fixtures";

const period = { startDate: "2025-07-01", endDate: "2026-06-30" };
const row = (extra: Partial<OwnMoneyRow> = {}): OwnMoneyRow => ({
  key: "r1", date: "2025-08-10", direction: "in", description: "Camp fees", amount: "5,000", note: "", ...extra,
});

describe("own money helpers", () => {
  it.each([
    [{}, null],
    [{ description: " " }, "Say what the money was for"],
    [{ amount: "" }, "Enter an amount more than 0"],
    [{ amount: "0" }, "Enter an amount more than 0"],
    [{ amount: "-5" }, "Enter an amount more than 0"],
    [{ amount: "1.005" }, "Enter an amount more than 0"],
    [{ amount: "999999999" }, "That amount is too large"],
    [{ date: "" }, "Choose a date in the reporting period"],
    [{ date: "2024-01-01" }, "Choose a date in the reporting period"],
  ])("checks a row %j", (extra, problem) => expect(ownMoneyProblem(row(extra), period)).toBe(problem));

  it("saves only complete rows, with plain amounts", () => {
    expect(toOwnMoneyInputs([row(), row({ amount: "" })], period)).toEqual([
      { date: "2025-08-10", direction: "in", description: "Camp fees", amount: "5000", note: "" },
    ]);
  });

  it("adds in cents", () => {
    expect(ownMoneyTotals([
      { direction: "in", amount: "0.10" }, { direction: "in", amount: "0.20" }, { direction: "out", amount: "1.00" },
    ])).toEqual({ in: "0.30", out: "1.00", left: "-0.70" });
  });
});

function Editor({ start }: { start: OwnMoneyRow[] }) {
  const [rows, setRows] = useState(start);
  return <OwnMoneySectionEditor period={period} rows={rows} onChange={setRows} />;
}

describe("OwnMoneySectionEditor", () => {
  it("adds a row, warns until it is complete, then counts it", () => {
    render(<Editor start={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Add other money" }));
    expect(screen.queryByText(/Not saved yet/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Other money 1 Description"), { target: { value: "Camp fees" } });
    expect(screen.getByText("Not saved yet: enter an amount more than 0.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Other money 1 Amount (KES)"), { target: { value: "5,000" } });
    expect(screen.queryByText(/Not saved yet/)).not.toBeInTheDocument();
    expect(screen.getByTestId("own-money-total")).toHaveTextContent(/In.*5,000.*Out.*0.*Left.*5,000/);
    fireEvent.click(screen.getByRole("button", { name: "Remove other money number 1" }));
    expect(screen.queryByTestId("own-money-total")).not.toBeInTheDocument();
  });

  it("stops at the limit", () => {
    render(<Editor start={Array.from({ length: OWN_MONEY_MAX_LINES }, (_, i) => row({ key: `r${i}` }))} />);
    expect(screen.getByText("Add other money").closest("button")).toBeDisabled();
  });
});

describe("in the report", () => {
  const saved = { id: "1", order: 0, date: "2025-08-10", direction: "in" as const, description: "Camp fees", amount: "5000.00", note: "" };

  it("shows it in the preview, apart from the books, and nothing when there is none", () => {
    const { rerender } = render(<ReportPreview report={makeReport({ ownMoney: [saved] })} specs={SERVER_SPECS} />);
    const table = screen.getByTestId("report-own-money");
    expect(within(table).getByText(/Not from the church books/)).toBeInTheDocument();
    expect(within(table).getByText("Camp fees")).toBeInTheDocument();
    rerender(<ReportPreview report={makeReport()} specs={SERVER_SPECS} />);
    expect(screen.queryByTestId("report-own-money")).not.toBeInTheDocument();
  });

  it("autosaves under its own key, and an unfinished row blocks submitting", () => {
    const saveSection = vi.fn();
    const report = makeReport({ ownMoney: [saved], missing: [], canSubmit: true });
    const day = report.period.startDate;
    render(
      <ReportEditorView
        report={{ ...report, ownMoney: [{ ...saved, date: day }] }}
        specs={SERVER_SPECS}
        draft={{ saveSection, flush: vi.fn().mockResolvedValue(undefined), status: "saved", hasUnsaved: false }}
        onCarryForward={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    fireEvent.click(within(screen.getByTestId("dept-report-stepper")).getByRole("button", { name: "Financial Statement" }));
    fireEvent.change(screen.getByLabelText("Other money 1 Amount (KES)"), { target: { value: "6000" } });
    expect(saveSection).toHaveBeenLastCalledWith("ownMoney", [
      { date: day, direction: "in", description: "Camp fees", amount: "6000", note: "" },
    ]);
    fireEvent.change(screen.getByLabelText("Other money 1 Amount (KES)"), { target: { value: "" } });
    fireEvent.click(screen.getAllByRole("button", { name: /preview/i })[0]);
    expect(screen.getByText(/Finish or remove the rows/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit report" })).toBeDisabled();
  });
});
