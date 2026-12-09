/**
 * ReportPreview (DR-7; reused read-only by DR-8): laid out like the PDF.
 */
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { ReportPreview } from "@/components/department-reports/report-preview";

import { SERVER_SPECS, completeReport, item, report, statement } from "./editor/fixtures";

describe("ReportPreview", () => {
  it("has the PDF title, period and the nine numbered sections in order", () => {
    render(<ReportPreview report={completeReport()} specs={SERVER_SPECS} />);
    expect(screen.getByRole("heading", { level: 2, name: "Building Fund Department Report" })).toBeInTheDocument();
    expect(screen.getByText("Period 2026-2027")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "1. Introduction / Departmental Mission",
      "2. Leaders",
      "3. Objectives",
      "4. Achievements",
      "5. Challenges",
      "6. Recommendations",
      "7. Financial Statement",
      "8. Inventory",
      "9. Conclusion",
    ]);
  });

  it("shows the content of each section, with achievements linked to objectives", () => {
    render(<ReportPreview report={completeReport()} specs={SERVER_SPECS} />);
    expect(screen.getByText("We look after the church buildings.")).toBeInTheDocument();
    expect(screen.getByText("Dan Builder")).toBeInTheDocument();
    // Phones stay in the editor; the report itself (like the PDF) shows name and role only.
    expect(screen.getByText("Department leader")).toBeInTheDocument();
    expect(screen.queryByText(/254700000001/)).not.toBeInTheDocument();
    expect(screen.getByText("Repair the roof")).toBeInTheDocument();
    expect(screen.getByText("Fulfils: Repair the roof")).toBeInTheDocument();
    expect(screen.getAllByText("None recorded.")).toHaveLength(3); // challenges, recommendations, inventory (as in the PDF)
    expect(screen.getByTestId("financial-row-money-in")).toHaveTextContent("KES 4,500.00");
    expect(screen.getByText("Paint")).toBeInTheDocument(); // a line note
  });

  it("shows the inventory as a table with condition labels (S1)", () => {
    render(
      <ReportPreview
        report={completeReport({
          inventoryItems: [
            { id: "2", order: 1, item: "Plastic chairs", quantity: 1200, condition: "fair", note: "5 need repair" },
            { id: "1", order: 0, item: "Keyboard", quantity: 1, condition: "good", note: "" },
          ],
        })}
        specs={SERVER_SPECS}
      />,
    );
    const rows = within(screen.getByTestId("dept-report-preview-inventory")).getAllByRole("row");
    expect(rows.map((r) => r.textContent)).toEqual([
      "ItemQuantityConditionNote",
      "Keyboard1Good",
      "Plastic chairs1,200Fair5 need repair",
    ]);
  });

  it("marks empty required sections and says whether the money is frozen", () => {
    const { rerender } = render(<ReportPreview report={report()} specs={SERVER_SPECS} />);
    expect(screen.getAllByText("Not filled in yet.")).toHaveLength(2); // introduction, conclusion
    expect(screen.getByText(/From the treasurer's books as of/)).toBeInTheDocument();
    rerender(<ReportPreview report={report({ financial: statement({ frozen: true }) })} specs={SERVER_SPECS} />);
    expect(screen.getByText(/Frozen on submission as of/)).toBeInTheDocument();
  });

  it("is read-only and never shows a status badge", () => {
    render(<ReportPreview report={completeReport({ items: [item("11", "objective", 0, "Repair the roof")] })} />);
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByTestId("dept-report-status")).not.toBeInTheDocument();
  });

  it("lets a reviewer add content under each section heading", () => {
    render(
      <ReportPreview
        report={completeReport()}
        specs={SERVER_SPECS}
        renderSectionExtras={(spec) => <span data-testid={`extra-${spec.key}`}>extra</span>}
      />,
    );
    const section = document.getElementById("preview-section-achievements")!;
    expect(within(section).getByTestId("extra-achievements")).toBeInTheDocument();
  });

  it("shows the children paid for, by purpose, under the money (ADR-0026)", () => {
    const rows = [{ purposeId: "7", purposeName: "T-shirts", children: 12, gifts: 9, total: "3600.00" }];
    render(<ReportPreview report={{ ...report(), childrenPaidFor: rows }} specs={SERVER_SPECS} />);
    const table = screen.getByRole("table", { name: "Children paid for, by purpose" });
    expect(within(table).getByText("T-shirts")).toBeInTheDocument();
    expect(within(table).getByText("12")).toBeInTheDocument();
    expect(within(table).getByText(/3,600/)).toBeInTheDocument();
  });

  it("leaves the children table out when nothing was given for children", () => {
    render(<ReportPreview report={report()} specs={SERVER_SPECS} />);
    expect(screen.queryByTestId("report-children-paid-for")).not.toBeInTheDocument();
  });
});
