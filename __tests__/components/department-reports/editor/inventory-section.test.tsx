/**
 * Section 8, Inventory (REPORTS_STATEMENT_WHATSAPP S1): add, edit, reorder and
 * remove rows; quantity and name checks; what the editor autosaves.
 */
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ReportEditorView, type EditorDraftApi } from "@/components/department-reports/editor/report-editor";
import { inventoryRowsFrom, toInventoryInputs, type InventoryRow } from "@/components/department-reports/editor/helpers";
import { InventorySectionEditor, quantityProblem } from "@/components/department-reports/editor/inventory-section";
import type { DepartmentReport } from "@/lib/department-reports/types";

import { SERVER_SPECS, report } from "./fixtures";

const spec = SERVER_SPECS.find((s) => s.key === "inventory")!;
const row = (key: string, item: string, quantity = "1", condition: InventoryRow["condition"] = "good", note = ""): InventoryRow => ({
  key, item, quantity, condition, note,
});

describe("inventory helpers", () => {
  it("reads saved items in order, quantity as text", () => {
    expect(
      inventoryRowsFrom([
        { id: "2", order: 1, item: "Chairs", quantity: 40, condition: "fair", note: "x" },
        { id: "1", order: 0, item: "Keyboard", quantity: 1, condition: "good", note: "" },
      ]).map(({ item, quantity, condition }) => [item, quantity, condition]),
    ).toEqual([["Keyboard", "1", "good"], ["Chairs", "40", "fair"]]);
  });

  it("saves named rows only, trimmed, with the quantity as a number", () => {
    expect(toInventoryInputs([row("a", " Keyboard ", " 2 "), row("b", "  "), row("c", "Tent", "", "poor", " torn ")])).toEqual([
      { item: "Keyboard", quantity: 2, condition: "good", note: "" },
      // A blank or non-numeric quantity is sent as 0 so the server refuses it with its message.
      { item: "Tent", quantity: 0, condition: "poor", note: "torn" },
    ]);
  });

  it.each([
    ["1", null],
    ["100000", null],
    ["0", "Quantity must be at least 1"],
    ["", "Enter a whole number"],
    ["2.5", "Enter a whole number"],
    ["100001", "Quantity can be at most 100,000"],
  ])("quantity %j → %j", (value, problem) => {
    expect(quantityProblem(value)).toBe(problem);
  });
});

describe("InventorySectionEditor", () => {
  function setup(rows: InventoryRow[]) {
    const onChange = vi.fn();
    render(<InventorySectionEditor spec={spec} rows={rows} onChange={onChange} />);
    return { onChange, user: userEvent.setup() };
  }

  it("says the section is optional when empty, and adds a row with sensible defaults", async () => {
    const { onChange, user } = setup([]);
    expect(screen.getByText("No items yet. This section is optional.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add item" }));
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ item: "", quantity: "1", condition: "good", note: "" })]);
  });

  it("edits each field of a row", () => {
    const { onChange } = setup([row("a", "Keyboard")]);
    fireEvent.change(screen.getByLabelText("Inventory item 1 Quantity"), { target: { value: "3" } });
    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ quantity: "3" })]);
    fireEvent.change(screen.getByLabelText("Inventory item 1 Condition"), { target: { value: "lost" } });
    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ condition: "lost" })]);
    fireEvent.change(screen.getByLabelText("Inventory item 1 Note"), { target: { value: "Stolen" } });
    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ note: "Stolen" })]);
  });

  it("offers the four conditions", () => {
    setup([row("a", "Keyboard")]);
    const select = screen.getByLabelText("Inventory item 1 Condition");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Good", "Fair", "Poor", "Lost"]);
  });

  it("moves and removes rows", async () => {
    const { onChange, user } = setup([row("a", "Keyboard"), row("b", "Chairs")]);
    await user.click(screen.getByRole("button", { name: "Move inventory item number 2 up" }));
    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ item: "Chairs" }), expect.objectContaining({ item: "Keyboard" })]);
    await user.click(screen.getByRole("button", { name: "Remove inventory item number 1" }));
    expect(onChange).toHaveBeenLastCalledWith([expect.objectContaining({ item: "Chairs" })]);
  });

  it("flags a blank name and a bad quantity once the field is left", () => {
    setup([row("a", "", "0")]);
    fireEvent.blur(screen.getByLabelText("Inventory item 1 Item"));
    fireEvent.blur(screen.getByLabelText("Inventory item 1 Quantity"));
    expect(screen.getByText("Name the item or remove this row")).toBeInTheDocument();
    expect(screen.getByText("Quantity must be at least 1")).toBeInTheDocument();
    expect(screen.getByLabelText("Inventory item 1 Quantity")).toHaveAttribute("aria-invalid", "true");
  });

  it("stops adding at the 200-item limit", () => {
    setup(Array.from({ length: 200 }, (_, i) => row(`r${i}`, `Item ${i}`)));
    // By text: finding a role among 800 fields takes seconds in jsdom.
    expect(screen.getByText("Add item").closest("button")).toBeDisabled();
    expect(screen.getByText("An inventory can have at most 200 items.")).toBeInTheDocument();
  });
});

describe("the editor's Inventory step", () => {
  function setup(r: DepartmentReport) {
    const draft: EditorDraftApi = { saveSection: vi.fn(), flush: vi.fn(async () => undefined), status: "idle", hasUnsaved: false };
    render(
      <ReportEditorView report={r} specs={SERVER_SPECS} draft={draft} onCarryForward={vi.fn(async () => null)} onSubmit={vi.fn(async () => null)} />,
    );
    fireEvent.click(within(screen.getByTestId("dept-report-stepper")).getByRole("button", { name: "Inventory" }));
    return { draft, user: userEvent.setup() };
  }

  it("is listed between Financial Statement and Conclusion as optional", () => {
    setup(report());
    const names = within(screen.getByTestId("dept-report-stepper"))
      .getAllByRole("button")
      .map((b) => b.textContent?.replace(/^\d/, "").replace(/Optional$/, ""));
    expect(names.slice(-3)).toEqual(["Financial Statement", "Inventory", "Conclusion"]);
    expect(within(screen.getByTestId("dept-report-stepper")).getByRole("button", { name: "Inventory" })).toHaveAccessibleDescription(
      "Optional, nothing added",
    );
  });

  it("autosaves the rows as the leader types", async () => {
    const { draft, user } = setup(report());
    await user.click(screen.getByRole("button", { name: "Add item" }));
    await user.type(screen.getByLabelText("Inventory item 1 Item"), "Keyboard");
    expect(draft.saveSection).toHaveBeenLastCalledWith("inventory", [
      { item: "Keyboard", quantity: 1, condition: "good", note: "" },
    ]);
  });

  it("shows the saved inventory", () => {
    setup(report({ inventoryItems: [{ id: "1", order: 0, item: "Keyboard", quantity: 1, condition: "fair", note: "" }] }));
    expect(screen.getByLabelText("Inventory item 1 Item")).toHaveValue("Keyboard");
    expect(screen.getByLabelText("Inventory item 1 Condition")).toHaveValue("fair");
  });
});
